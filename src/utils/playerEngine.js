/**
 * 全局单例流体音乐播放引擎
 * - 桌面多个小部件与主页面窗口完全实时共享同一 Audio 实例与播放状态
 * - 关闭主播放器窗口后，桌面小部件无缝继续播放与同步歌词
 * - 支持 OpenSubsonic 逐行同步歌词、Media Session 系统媒体键与 Scrobble 上报
 */

import {
  getCoverArtUrl,
  getStreamUrl,
  hasMediaAlternate,
  isMediaFailover,
  isServerConfigured,
  setMediaFailover,
  navidromeApi,
} from './navidromeClient.js';
import {
  DEFAULT_SERVER_CONFIG,
  isPublicMode,
  loadPlaybackPref,
  loadServerConfig,
  savePlaybackPref,
  subscribeConfigChanged,
} from './navidromeStore.js';

const PLAY_MODES = ['sequence', 'shuffle', 'single'];
const LYRIC_LEAD_MS = 220;

function computeActiveLyricIndex(lyrics, currentTimeSec) {
  if (!lyrics?.synced || !Array.isArray(lyrics.lines) || lyrics.lines.length === 0) {
    return -1;
  }
  const posMs = currentTimeSec * 1000 + LYRIC_LEAD_MS;
  let active = -1;
  for (let i = 0; i < lyrics.lines.length; i += 1) {
    const start = lyrics.lines[i].startMs;
    if (typeof start === 'number' && start <= posMs) {
      active = i;
    } else if (typeof start === 'number' && start > posMs) {
      break;
    }
  }
  return active;
}

class NavidromePlayerEngine {
  constructor() {
    this._audio = typeof Audio !== 'undefined' ? new Audio() : null;
    if (this._audio) {
      this._audio.preload = 'auto';
      this._audio.volume = 0.85;
      this._bindAudioEvents();
    }

    this._spCtx = null;
    this._listeners = new Set();
    this._lyricsCache = new Map();
    this._lyricsReqId = 0;
    this._initPromise = null;
    this._scrobbledSongId = null;
    this._loadedTrackId = null;
    this._lastTimeNotify = 0;
    this._failoverTrackId = null;

    this._state = {
      initialized: false,
      loadingLibrary: false,
      publicLocked: false,
      configured: false,
      serverConfig: { ...DEFAULT_SERVER_CONFIG },
      queue: [],
      currentIndex: -1,
      currentTrack: null,
      coverUrl: '',
      isPlaying: false,
      isBuffering: false,
      currentTime: 0,
      duration: 0,
      volume: 0.85,
      muted: false,
      playMode: 'sequence',
      lyrics: { synced: false, lines: [] },
      lyricsLoading: false,
      activeLyricIndex: -1,
      error: '',
    };

    subscribeConfigChanged((newConfig) => {
      this._applyNewServerConfig(newConfig);
    });
  }

  _bindAudioEvents() {
    const audio = this._audio;
    if (!audio) return;

    audio.addEventListener('play', () => {
      this._setState({ isPlaying: true, error: '' });
      this._updateMediaSessionPlaybackState();
    });

    audio.addEventListener('pause', () => {
      this._setState({ isPlaying: false, isBuffering: false });
      this._updateMediaSessionPlaybackState();
    });

    audio.addEventListener('waiting', () => {
      this._setState({ isBuffering: true });
    });

    audio.addEventListener('playing', () => {
      this._setState({ isPlaying: true, isBuffering: false, error: '' });
      this._updateMediaSessionPlaybackState();
    });

    audio.addEventListener('canplay', () => {
      this._setState({ isBuffering: false });
    });

    audio.addEventListener('loadedmetadata', () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : (this._state.currentTrack?.duration || 0);
      this._setState({ duration: dur });
    });

    audio.addEventListener('timeupdate', () => {
      const now = Date.now();
      const ct = audio.currentTime || 0;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : (this._state.duration || this._state.currentTrack?.duration || 0);
      const nextLyricIdx = computeActiveLyricIndex(this._state.lyrics, ct);
      const lyricChanged = nextLyricIdx !== this._state.activeLyricIndex;

      // 节流高频进度刷新，但在歌词切行时立即更新
      if (lyricChanged || now - this._lastTimeNotify >= 220) {
        this._lastTimeNotify = now;
        this._setState({
          currentTime: ct,
          duration: dur,
          activeLyricIndex: nextLyricIdx,
        });
      }

      // 播放超过 50% 或 4 分钟时上报 Scrobble
      const track = this._state.currentTrack;
      if (
        track
        && this._scrobbledSongId !== track.id
        && dur > 10
        && (ct >= dur * 0.5 || ct >= 240)
      ) {
        this._scrobbledSongId = track.id;
        navidromeApi.scrobble(this._spCtx, this._state.serverConfig, track.id, true);
      }
    });

    audio.addEventListener('ended', () => {
      if (this._state.playMode === 'single') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      this.next(true);
    });

    audio.addEventListener('error', () => {
      if (this._tryMediaFailover()) return;
      this._setState({
        isPlaying: false,
        isBuffering: false,
        error: 'AUDIO_PLAYBACK_ERROR',
      });
    });
  }

  getState() {
    return this._state;
  }

  /**
   * 音频加载失败时，改用另一个服务器地址（公网/内网）重试一次
   */
  _tryMediaFailover() {
    const track = this._state.currentTrack;
    if (!track?.id || !this._audio?.getAttribute('src')) return false;
    if (this._failoverTrackId === track.id) return false;
    if (!hasMediaAlternate(this._state.serverConfig, this._spCtx)) return false;

    this._failoverTrackId = track.id;
    setMediaFailover(!isMediaFailover());
    const resumeAt = this._audio.currentTime || 0;
    const coverUrl = getCoverArtUrl(this._state.serverConfig, this._spCtx, track.coverArt, 480);
    const streamUrl = getStreamUrl(
      this._state.serverConfig,
      this._spCtx,
      track.id,
      this._state.serverConfig.quality,
    );
    this._setState({ coverUrl, isBuffering: true, error: '' });
    this._audio.src = streamUrl;
    this._audio.load();
    if (resumeAt > 0) {
      this._audio.currentTime = resumeAt;
    }
    this._audio.play().catch(() => {
      this._setState({ isPlaying: false, isBuffering: false });
    });
    return true;
  }

  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  _emit() {
    const snapshot = this._state;
    this._listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch {
        // Ignore subscriber error
      }
    });
  }

  _setState(patch) {
    this._state = { ...this._state, ...patch };
    this._emit();
  }

  getCoverUrl(coverArtId, size = 400) {
    if (!coverArtId) return '';
    return getCoverArtUrl(this._state.serverConfig, this._spCtx, coverArtId, size);
  }

  async ensureInitialized(spCtx) {
    if (spCtx) {
      this._spCtx = spCtx;
    }

    if (isPublicMode(this._spCtx)) {
      this._setState({
        initialized: true,
        publicLocked: true,
        configured: false,
      });
      return this._state;
    }

    if (this._state.initialized && this._state.configured && this._state.queue.length > 0) {
      return this._state;
    }

    if (this._initPromise) {
      return this._initPromise;
    }

    this._initPromise = (async () => {
      try {
        const [serverConfig, pref] = await Promise.all([
          loadServerConfig(this._spCtx),
          loadPlaybackPref(this._spCtx),
        ]);

        if (this._audio) {
          this._audio.volume = pref.volume;
        }

        const configured = isServerConfigured(serverConfig);
        this._setState({
          initialized: true,
          publicLocked: false,
          configured,
          serverConfig,
          volume: pref.volume,
          playMode: pref.playMode,
          error: '',
        });

        if (configured && this._state.queue.length === 0) {
          await this.loadRandomMix(false);
        }
      } finally {
        this._initPromise = null;
      }
      return this._state;
    })();

    return this._initPromise;
  }

  async _applyNewServerConfig(newConfig) {
    const prevKey = `${this._state.serverConfig.serverUrl}|${this._state.serverConfig.lanUrl}|${this._state.serverConfig.username}|${this._state.serverConfig.password}`;
    const nextKey = `${newConfig.serverUrl}|${newConfig.lanUrl}|${newConfig.username}|${newConfig.password}`;
    const configured = isServerConfigured(newConfig);

    if (prevKey !== nextKey) {
      setMediaFailover(false);
      this._failoverTrackId = null;
    }

    this._setState({
      serverConfig: newConfig,
      configured,
      publicLocked: isPublicMode(this._spCtx),
      error: '',
    });

    if (configured && (prevKey !== nextKey || this._state.queue.length === 0)) {
      this._lyricsCache.clear();
      this._loadedTrackId = null;
      await this.loadRandomMix(false);
    } else if (!configured) {
      if (this._audio) {
        this._audio.pause();
        this._audio.removeAttribute('src');
      }
      this._loadedTrackId = null;
      this._setState({
        queue: [],
        currentIndex: -1,
        currentTrack: null,
        coverUrl: '',
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        lyrics: { synced: false, lines: [] },
        activeLyricIndex: -1,
      });
    }
  }

  async loadRandomMix(autoPlay = false) {
    if (!this._state.configured) return [];
    this._setState({ loadingLibrary: true, error: '' });
    try {
      const songs = await navidromeApi.getRandomSongs(this._spCtx, this._state.serverConfig, 30);
      if (songs.length > 0) {
        await this.playQueue(songs, 0, autoPlay);
      } else {
        this._setState({ loadingLibrary: false });
      }
      return songs;
    } catch (err) {
      this._setState({
        loadingLibrary: false,
        error: err?.message || 'LOAD_FAILED',
      });
      return [];
    }
  }

  async playQueue(songs, startIndex = 0, autoPlay = true) {
    if (!Array.isArray(songs) || songs.length === 0) return;
    const safeIndex = Math.max(0, Math.min(songs.length - 1, startIndex));
    const track = songs[safeIndex];

    this._setState({
      queue: songs.slice(),
      currentIndex: safeIndex,
      loadingLibrary: false,
    });

    await this._loadTrack(track, autoPlay);
  }

  async playAt(index, autoPlay = true) {
    const { queue } = this._state;
    if (!queue.length || index < 0 || index >= queue.length) return;
    this._setState({ currentIndex: index });
    await this._loadTrack(queue[index], autoPlay);
  }

  enqueueNext(song) {
    if (!song?.id) return;
    const queue = this._state.queue.slice();
    const existingIdx = queue.findIndex((s) => s.id === song.id);
    let currentIndex = this._state.currentIndex;

    if (existingIdx === currentIndex && existingIdx !== -1) {
      return;
    }
    if (existingIdx !== -1) {
      queue.splice(existingIdx, 1);
      if (existingIdx < currentIndex) {
        currentIndex -= 1;
      }
    }

    const insertPos = currentIndex >= 0 ? currentIndex + 1 : 0;
    queue.splice(insertPos, 0, song);
    this._setState({ queue, currentIndex });
  }

  async _loadTrack(track, autoPlay) {
    if (!track) return;
    const coverUrl = getCoverArtUrl(this._state.serverConfig, this._spCtx, track.coverArt, 480);
    const streamUrl = getStreamUrl(
      this._state.serverConfig,
      this._spCtx,
      track.id,
      this._state.serverConfig.quality,
    );

    this._scrobbledSongId = null;
    this._loadedTrackId = track.id;

    this._setState({
      currentTrack: track,
      coverUrl,
      currentTime: 0,
      duration: track.duration || 0,
      isBuffering: Boolean(autoPlay),
      activeLyricIndex: -1,
      error: '',
    });

    if (this._audio && streamUrl) {
      this._audio.src = streamUrl;
      this._audio.load();
      if (autoPlay) {
        try {
          await this._audio.play();
          navidromeApi.scrobble(this._spCtx, this._state.serverConfig, track.id, false);
        } catch {
          this._setState({ isPlaying: false, isBuffering: false });
        }
      }
    }

    this._updateMediaSessionMetadata(track, coverUrl);
    this._fetchLyricsForTrack(track);
  }

  async _fetchLyricsForTrack(track) {
    if (!track?.id) return;

    if (this._lyricsCache.has(track.id)) {
      const cached = this._lyricsCache.get(track.id);
      const activeIdx = computeActiveLyricIndex(cached, this._state.currentTime);
      this._setState({
        lyrics: cached,
        lyricsLoading: false,
        activeLyricIndex: activeIdx,
      });
      return;
    }

    this._lyricsReqId += 1;
    const reqId = this._lyricsReqId;
    this._setState({
      lyrics: { synced: false, lines: [] },
      lyricsLoading: true,
      activeLyricIndex: -1,
    });

    try {
      const result = await navidromeApi.getLyrics(this._spCtx, this._state.serverConfig, track);
      this._lyricsCache.set(track.id, result);
      if (reqId === this._lyricsReqId && this._state.currentTrack?.id === track.id) {
        const activeIdx = computeActiveLyricIndex(result, this._state.currentTime);
        this._setState({
          lyrics: result,
          lyricsLoading: false,
          activeLyricIndex: activeIdx,
        });
      }
    } catch {
      if (reqId === this._lyricsReqId) {
        this._setState({
          lyrics: { synced: false, lines: [] },
          lyricsLoading: false,
          activeLyricIndex: -1,
        });
      }
    }
  }

  async togglePlay() {
    if (!this._state.configured) return;
    if (!this._state.currentTrack) {
      await this.loadRandomMix(true);
      return;
    }
    if (!this._audio) return;

    if (this._state.isPlaying) {
      this._audio.pause();
      return;
    }

    if (!this._audio.src || this._loadedTrackId !== this._state.currentTrack.id) {
      await this._loadTrack(this._state.currentTrack, true);
      return;
    }

    try {
      await this._audio.play();
    } catch {
      this._setState({ isPlaying: false, isBuffering: false });
    }
  }

  async next(autoPlay = true) {
    const { queue, currentIndex, playMode } = this._state;
    if (!queue.length) {
      await this.loadRandomMix(autoPlay);
      return;
    }
    let nextIndex = 0;
    if (playMode === 'shuffle' && queue.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * queue.length);
      } while (nextIndex === currentIndex);
    } else {
      nextIndex = (currentIndex + 1) % queue.length;
    }
    await this.playAt(nextIndex, autoPlay);
  }

  async prev(autoPlay = true) {
    const { queue, currentIndex } = this._state;
    if (!queue.length) return;
    if (this._audio && this._audio.currentTime > 4) {
      this.seek(0);
      return;
    }
    const prevIndex = (currentIndex - 1 + queue.length) % queue.length;
    await this.playAt(prevIndex, autoPlay);
  }

  seek(seconds) {
    if (!this._audio || !Number.isFinite(seconds)) return;
    const dur = this._state.duration || this._state.currentTrack?.duration || 0;
    const target = Math.max(0, dur > 0 ? Math.min(dur, seconds) : Math.max(0, seconds));
    try {
      this._audio.currentTime = target;
    } catch {
      // Ignore if audio not ready
    }
    const nextLyricIdx = computeActiveLyricIndex(this._state.lyrics, target);
    this._setState({
      currentTime: target,
      activeLyricIndex: nextLyricIdx,
    });
  }

  setVolume(vol) {
    const clamped = Math.max(0, Math.min(1, Number(vol)));
    if (this._audio) {
      this._audio.volume = clamped;
      this._audio.muted = clamped === 0;
    }
    this._setState({
      volume: clamped,
      muted: clamped === 0,
    });
    savePlaybackPref(this._spCtx, { volume: clamped, playMode: this._state.playMode });
  }

  toggleMute() {
    if (!this._audio) return;
    const nextMuted = !this._state.muted;
    this._audio.muted = nextMuted;
    this._setState({ muted: nextMuted });
  }

  cyclePlayMode() {
    const idx = PLAY_MODES.indexOf(this._state.playMode);
    const nextMode = PLAY_MODES[(idx + 1) % PLAY_MODES.length];
    this._setState({ playMode: nextMode });
    savePlaybackPref(this._spCtx, { volume: this._state.volume, playMode: nextMode });
  }

  async toggleStar(targetSong = null) {
    const song = targetSong || this._state.currentTrack;
    if (!song?.id || !this._state.configured) return null;
    const nextStarred = !song.starred;

    // 乐观更新本地队列与当前歌曲
    const updatedQueue = this._state.queue.map((s) => (
      s.id === song.id ? { ...s, starred: nextStarred } : s
    ));
    const updatedCurrent = this._state.currentTrack?.id === song.id
      ? { ...this._state.currentTrack, starred: nextStarred }
      : this._state.currentTrack;

    this._setState({
      queue: updatedQueue,
      currentTrack: updatedCurrent,
    });

    try {
      await navidromeApi.setStarred(this._spCtx, this._state.serverConfig, song.id, nextStarred);
      return nextStarred;
    } catch {
      // 回滚
      const rolledQueue = this._state.queue.map((s) => (
        s.id === song.id ? { ...s, starred: !nextStarred } : s
      ));
      const rolledCurrent = this._state.currentTrack?.id === song.id
        ? { ...this._state.currentTrack, starred: !nextStarred }
        : this._state.currentTrack;
      this._setState({
        queue: rolledQueue,
        currentTrack: rolledCurrent,
      });
      return null;
    }
  }

  _updateMediaSessionMetadata(track, coverUrl) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const MediaMeta = globalThis.MediaMetadata;
      if (MediaMeta) {
        navigator.mediaSession.metadata = new MediaMeta({
          title: track.title || '',
          artist: track.artist || '',
          album: track.album || '',
          artwork: coverUrl ? [{ src: coverUrl, sizes: '480x480', type: 'image/jpeg' }] : [],
        });
      }
      navigator.mediaSession.setActionHandler('play', () => this.togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => this.togglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => this.prev(true));
      navigator.mediaSession.setActionHandler('nexttrack', () => this.next(true));
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details?.seekTime === 'number') {
          this.seek(details.seekTime);
        }
      });
    } catch {
      // Ignore Media Session unsupported errors
    }
  }

  _updateMediaSessionPlaybackState() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = this._state.isPlaying ? 'playing' : 'paused';
    } catch {
      // Ignore
    }
  }
}

export const playerEngine = new NavidromePlayerEngine();
