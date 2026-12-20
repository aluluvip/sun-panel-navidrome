/**
 * Navidrome 沉浸式流体毛玻璃音乐库与全屏歌词主页面
 */

import { SunPanelPageElement } from '@sun-panel/micro-app';
import { html, css } from 'lit';
import { navidromeApi } from '../utils/navidromeClient.js';
import { playerEngine } from '../utils/playerEngine.js';
import {
  marqueeStyles,
  renderMarquee,
  syncMarquees,
} from '../utils/marquee.js';
import {
  formatQualityBadge,
  formatTime,
  getGlassTheme,
} from '../utils/themes.js';
import {
  iconBack,
  iconDisc,
  iconHeart,
  iconMusicNote,
  iconNext,
  iconPause,
  iconPlay,
  iconPlaylist,
  iconPlus,
  iconPrev,
  iconQueue,
  iconRefresh,
  iconRepeat,
  iconSearch,
  iconSettings,
  iconShuffle,
  iconSparkles,
  iconVolume,
} from '../utils/icons.js';

export class NavidromeMainPage extends SunPanelPageElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
    playerState: { type: Object, attribute: false },
    activeView: { type: String },
    accentTheme: { type: String },
    loadingView: { type: Boolean },
    viewError: { type: String },
    discoverSongs: { type: Array },
    starredSongs: { type: Array },
    albums: { type: Array },
    albumSort: { type: String },
    selectedAlbum: { type: Object },
    playlists: { type: Array },
    selectedPlaylist: { type: Object },
    searchQuery: { type: String },
    searchResults: { type: Object },
    showQueueDrawer: { type: Boolean },
    toastMessage: { type: String },
    coverFailed: { type: Boolean },
  };

  constructor() {
    super();
    this.playerState = playerEngine.getState();
    this.activeView = 'now-playing';
    this.accentTheme = 'aurora';
    this.loadingView = false;
    this.viewError = '';
    this.discoverSongs = [];
    this.starredSongs = [];
    this.albums = [];
    this.albumSort = 'recent';
    this.selectedAlbum = null;
    this.playlists = [];
    this.selectedPlaylist = null;
    this.searchQuery = '';
    this.searchResults = { songs: [], albums: [] };
    this.showQueueDrawer = false;
    this.toastMessage = '';
    this.coverFailed = false;
    this._unsubscribe = null;
    this._resizeObserver = null;
    this._searchTimerId = null;
    this._toastTimerId = null;
    this._lastCoverUrl = '';
    this._lastScrolledLyricIdx = -2;
    this._lastMarqueeSig = '';
  }

  async onInitialized(param) {
    const custom = param?.customParam || this.spCtx?.customParam || {};
    if (custom.accentTheme) {
      this.accentTheme = custom.accentTheme;
    }
    if (custom.initialView) {
      this.activeView = custom.initialView;
    }

    this._unsubscribe = playerEngine.subscribe((nextState) => {
      if (nextState.coverUrl !== this._lastCoverUrl) {
        this._lastCoverUrl = nextState.coverUrl;
        this.coverFailed = false;
      }
      this.playerState = nextState;
    });

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => {
        this._lastMarqueeSig = '';
        syncMarquees(this.renderRoot);
      });
      this._resizeObserver.observe(this);
    }

    await playerEngine.ensureInitialized(this.spCtx);

    if (this.playerState.configured && this.activeView !== 'now-playing') {
      this._loadViewData(this.activeView);
    } else if (this.playerState.configured && this.playerState.queue.length > 0) {
      this.discoverSongs = this.playerState.queue.slice();
    }
  }

  onDisconnected() {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
    }
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    this._clearTimer('_searchTimerId');
    this._clearTimer('_toastTimerId');
  }

  updated() {
    this._syncLyricsScroll();
    const t = this.playerState?.currentTrack;
    const sig = `${t?.id || ''}|${t?.title || ''}|${t?.artist || ''}`;
    if (sig !== this._lastMarqueeSig) {
      this._lastMarqueeSig = sig;
      syncMarquees(this.renderRoot);
    }
  }

  _setTimer(field, fn, delay) {
    this._clearTimer(field);
    const timerApi = this.spCtx?.api?.timer;
    if (timerApi?.setTimeout) {
      this[field] = { kind: 'sp', id: timerApi.setTimeout(fn, delay) };
    } else {
      this[field] = { kind: 'native', id: globalThis.setTimeout(fn, delay) };
    }
  }

  _clearTimer(field) {
    const entry = this[field];
    if (!entry) return;
    if (entry.kind === 'sp') {
      this.spCtx?.api?.timer?.clearTimeout?.(entry.id);
    } else {
      globalThis.clearTimeout(entry.id);
    }
    this[field] = null;
  }

  _showToast(msg) {
    this.toastMessage = msg;
    this._setTimer('_toastTimerId', () => {
      this.toastMessage = '';
    }, 2200);
  }

  _syncLyricsScroll() {
    if (this.activeView !== 'now-playing') return;
    const idx = this.playerState.activeLyricIndex;
    if (idx === this._lastScrolledLyricIdx) return;
    this._lastScrolledLyricIdx = idx;

    const scroller = this.renderRoot?.querySelector('.stage-lyrics-scroll');
    if (!scroller) return;
    if (idx < 0) {
      scroller.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const activeEl = scroller.querySelector(`.stage-lyric-line[data-idx="${idx}"]`);
    if (!activeEl) return;
    const top = Math.max(0, activeEl.offsetTop - (scroller.clientHeight - activeEl.clientHeight) / 2);
    scroller.scrollTo({ top, behavior: 'smooth' });
  }

  _openConfigPage() {
    this.spCtx?.api?.window?.open({
      componentName: 'navidrome-config',
      title: this.t('CONFIG_TITLE'),
      customParam: { fromMainPage: true },
      windowConfig: {
        width: 680,
        height: 680,
        resize: true,
        move: true,
      },
    });
  }

  async _switchView(view) {
    this.activeView = view;
    this.selectedAlbum = null;
    this.selectedPlaylist = null;
    this.viewError = '';
    this._lastScrolledLyricIdx = -2;

    if (view !== 'now-playing' && view !== 'search') {
      await this._loadViewData(view);
    }
  }

  async _loadViewData(view, force = false) {
    const { configured, serverConfig } = this.playerState;
    if (!configured) return;

    this.loadingView = true;
    this.viewError = '';

    try {
      if (view === 'discover') {
        if (force || this.discoverSongs.length === 0) {
          this.discoverSongs = await navidromeApi.getRandomSongs(this.spCtx, serverConfig, 30);
        }
      } else if (view === 'starred') {
        this.starredSongs = await navidromeApi.getStarredSongs(this.spCtx, serverConfig);
      } else if (view === 'albums') {
        this.albums = await navidromeApi.getAlbums(this.spCtx, serverConfig, this.albumSort, 30, 0);
      } else if (view === 'playlists') {
        this.playlists = await navidromeApi.getPlaylists(this.spCtx, serverConfig);
      }
    } catch (err) {
      this.viewError = err?.message || this.t('LOAD_FAILED');
    } finally {
      this.loadingView = false;
    }
  }

  async _openAlbumDetail(albumId) {
    const { serverConfig } = this.playerState;
    this.loadingView = true;
    this.viewError = '';
    try {
      this.selectedAlbum = await navidromeApi.getAlbum(this.spCtx, serverConfig, albumId);
    } catch (err) {
      this.viewError = err?.message || this.t('LOAD_FAILED');
    } finally {
      this.loadingView = false;
    }
  }

  async _openPlaylistDetail(playlistId) {
    const { serverConfig } = this.playerState;
    this.loadingView = true;
    this.viewError = '';
    try {
      this.selectedPlaylist = await navidromeApi.getPlaylist(this.spCtx, serverConfig, playlistId);
    } catch (err) {
      this.viewError = err?.message || this.t('LOAD_FAILED');
    } finally {
      this.loadingView = false;
    }
  }

  _handleSearchInput(e) {
    const q = e.target.value;
    this.searchQuery = q;
    this._setTimer('_searchTimerId', async () => {
      const trimmed = this.searchQuery.trim();
      if (!trimmed) {
        this.searchResults = { songs: [], albums: [] };
        return;
      }
      this.loadingView = true;
      this.viewError = '';
      try {
        this.searchResults = await navidromeApi.search(
          this.spCtx,
          this.playerState.serverConfig,
          trimmed,
        );
      } catch (err) {
        this.viewError = err?.message || this.t('LOAD_FAILED');
      } finally {
        this.loadingView = false;
      }
    }, 320);
  }

  async _handleStarTrack(song, e) {
    e?.stopPropagation();
    const res = await playerEngine.toggleStar(song);
    if (res !== null) {
      const patchList = (list) => list.map((s) => (s.id === song.id ? { ...s, starred: res } : s));
      this.discoverSongs = patchList(this.discoverSongs);
      this.starredSongs = res
        ? patchList(this.starredSongs)
        : this.starredSongs.filter((s) => s.id !== song.id);
      if (this.selectedAlbum) {
        this.selectedAlbum = { ...this.selectedAlbum, songs: patchList(this.selectedAlbum.songs) };
      }
      if (this.selectedPlaylist) {
        this.selectedPlaylist = { ...this.selectedPlaylist, songs: patchList(this.selectedPlaylist.songs) };
      }
      if (this.searchResults?.songs?.length) {
        this.searchResults = { ...this.searchResults, songs: patchList(this.searchResults.songs) };
      }
      this._showToast(res ? this.t('STARRED_SUCCESS') : this.t('UNSTARRED_SUCCESS'));
    }
  }

  _handleEnqueueNext(song, e) {
    e?.stopPropagation();
    playerEngine.enqueueNext(song);
    this._showToast(this.t('ADDED_TO_QUEUE'));
  }

  _handleSeekBarClick(e) {
    const dur = this.playerState.duration || this.playerState.currentTrack?.duration || 0;
    if (!dur) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    playerEngine.seek(ratio * dur);
  }

  _handleVolumeClick(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    playerEngine.setVolume(ratio);
  }

  _renderModeIcon(mode) {
    if (mode === 'shuffle') return iconShuffle();
    if (mode === 'single') return iconRepeat(true);
    return iconRepeat(false);
  }

  _renderSongList(songs) {
    const currentId = this.playerState.currentTrack?.id;
    const isPlaying = this.playerState.isPlaying;

    return html`
      <div class="song-table">
        ${songs.map((song, idx) => {
    const isCurrent = song.id === currentId;
    const thumb = playerEngine.getCoverUrl(song.coverArt, 120);
    const quality = formatQualityBadge(song);
    return html`
            <div
              class="song-row ${isCurrent ? 'active' : ''}"
              @click=${() => playerEngine.playQueue(songs, idx, true)}
            >
              <span class="song-idx">
                ${isCurrent && isPlaying
    ? html`<span class="eq-mini"><i></i><i></i><i></i></span>`
    : idx + 1}
              </span>
              <div class="song-thumb">
                ${thumb ? html`<img src=${thumb} alt="" loading="lazy" />` : html`<span class="mini-ico">${iconMusicNote()}</span>`}
              </div>
              <div class="song-info">
                <div class="song-title-line">
                  <span class="song-title">${song.title}</span>
                  ${quality ? html`<span class="quality-pill">${quality}</span>` : ''}
                </div>
                <div class="song-sub">
                  ${song.artist || this.t('UNKNOWN_ARTIST')}${song.album ? ` · ${song.album}` : ''}
                </div>
              </div>
              <div class="song-actions">
                <button
                  type="button"
                  class="row-btn"
                  title=${this.t('ADDED_TO_QUEUE')}
                  @click=${(e) => this._handleEnqueueNext(song, e)}
                >
                  ${iconPlus()}
                </button>
                <button
                  type="button"
                  class="row-btn heart ${song.starred ? 'starred' : ''}"
                  title=${song.starred ? this.t('BTN_UNSTAR') : this.t('BTN_STAR')}
                  @click=${(e) => this._handleStarTrack(song, e)}
                >
                  ${iconHeart(Boolean(song.starred))}
                </button>
                <span class="song-dur">${formatTime(song.duration)}</span>
              </div>
            </div>
          `;
  })}
      </div>
    `;
  }

  _renderNowPlayingView() {
    const {
      currentTrack,
      coverUrl,
      isPlaying,
      lyrics,
      lyricsLoading,
      activeLyricIndex,
    } = this.playerState;
    const quality = formatQualityBadge(currentTrack);

    return html`
      <div class="now-playing-stage">
        <div class="stage-cover-col">
          <div class="stage-art-frame ${isPlaying ? 'playing' : ''}">
            ${coverUrl && !this.coverFailed
    ? html`<img src=${coverUrl} alt="" @error=${() => { this.coverFailed = true; }} />`
    : html`<div class="stage-art-empty">${iconMusicNote()}</div>`}
            <div class="stage-art-sheen"></div>
          </div>

          <div class="stage-meta">
            <div class="stage-title-row">
              <h2 class="stage-title">${currentTrack?.title || this.t('APP_NAME')}</h2>
              ${currentTrack
    ? html`
                  <button
                    type="button"
                    class="row-btn heart lg ${currentTrack.starred ? 'starred' : ''}"
                    @click=${(e) => this._handleStarTrack(currentTrack, e)}
                  >
                    ${iconHeart(Boolean(currentTrack.starred))}
                  </button>
                `
    : ''}
            </div>
            <div class="stage-artist">
              ${currentTrack?.artist || this.t('READY_TO_PLAY')}
              ${currentTrack?.album ? ` · ${currentTrack.album}` : ''}
            </div>
            ${quality ? html`<span class="quality-pill lg">${quality}</span>` : ''}
          </div>
        </div>

        <div class="stage-lyrics-col">
          ${lyricsLoading
    ? html`<div class="stage-lyrics-empty">${this.t('LYRICS_LOADING')}</div>`
    : (!lyrics?.lines?.length
      ? html`
                <div class="stage-lyrics-empty">
                  <span class="empty-spark">${iconSparkles()}</span>
                  <div>${currentTrack ? this.t('LYRICS_EMPTY') : this.t('READY_TO_PLAY')}</div>
                </div>
              `
      : html`
                <div class="stage-lyrics-scroll">
                  <div class="stage-lyrics-spacer"></div>
                  ${lyrics.lines.map((line, idx) => {
        const isActive = lyrics.synced && idx === activeLyricIndex;
        const dist = lyrics.synced && activeLyricIndex >= 0 ? Math.abs(idx - activeLyricIndex) : 1;
        const cls = isActive ? 'active' : (dist === 1 ? 'near' : 'far');
        const seekable = typeof line.startMs === 'number';
        return html`
                      <div
                        class="stage-lyric-line ${cls} ${seekable ? 'seekable' : ''}"
                        data-idx=${idx}
                        @click=${seekable ? () => {
        playerEngine.seek(line.startMs / 1000);
        if (!this.playerState.isPlaying) playerEngine.togglePlay();
      } : null}
                      >
                        ${line.text}
                      </div>
                    `;
      })}
                  <div class="stage-lyrics-spacer"></div>
                </div>
              `)}
        </div>
      </div>
    `;
  }

  _renderAlbumsView() {
    if (this.selectedAlbum) {
      const a = this.selectedAlbum;
      const cover = playerEngine.getCoverUrl(a.coverArt, 360);
      return html`
        <div class="view-pane">
          <div class="detail-head">
            <button type="button" class="ghost-btn" @click=${() => { this.selectedAlbum = null; }}>
              <span class="ico-16">${iconBack()}</span>
              <span>${this.t('BACK_TO_LIST')}</span>
            </button>
          </div>
          <div class="collection-banner">
            <div class="banner-cover">
              ${cover ? html`<img src=${cover} alt="" />` : html`<div class="stage-art-empty">${iconDisc()}</div>`}
            </div>
            <div class="banner-info">
              <h2>${a.name}</h2>
              <p>${a.artist || this.t('UNKNOWN_ARTIST')}${a.year ? ` · ${a.year}` : ''} · ${this.t('ALBUM_SONGS_COUNT', { count: a.songs.length })}</p>
              <div class="banner-btns">
                <button type="button" class="accent-btn" @click=${() => playerEngine.playQueue(a.songs, 0, true)}>
                  <span class="ico-15">${iconPlay()}</span>
                  <span>${this.t('PLAY_ALL')}</span>
                </button>
              </div>
            </div>
          </div>
          ${this._renderSongList(a.songs)}
        </div>
      `;
    }

    return html`
      <div class="view-pane">
        <div class="view-header">
          <h2>${this.t('NAV_ALBUMS')}</h2>
          <div class="pill-tabs">
            ${['recent', 'frequent', 'newest', 'random'].map((sortKey) => html`
              <button
                type="button"
                class="pill-tab ${this.albumSort === sortKey ? 'active' : ''}"
                @click=${() => { this.albumSort = sortKey; this._loadViewData('albums', true); }}
              >
                ${sortKey === 'recent' ? this.t('NAV_RECENT') : (sortKey === 'frequent' ? '常听' : (sortKey === 'newest' ? '最新' : '随机'))}
              </button>
            `)}
          </div>
        </div>
        ${this.albums.length === 0
    ? html`<div class="empty-box">${this.t('EMPTY_ALBUMS')}</div>`
    : html`
            <div class="card-grid">
              ${this.albums.map((album) => {
    const cover = playerEngine.getCoverUrl(album.coverArt, 300);
    return html`
                  <div class="media-card" @click=${() => this._openAlbumDetail(album.id)}>
                    <div class="media-cover">
                      ${cover ? html`<img src=${cover} alt="" loading="lazy" />` : html`<div class="stage-art-empty">${iconDisc()}</div>`}
                      <span class="card-play-badge">${iconPlay()}</span>
                    </div>
                    <div class="media-title">${album.name}</div>
                    <div class="media-sub">${album.artist || this.t('UNKNOWN_ARTIST')}</div>
                  </div>
                `;
  })}
            </div>
          `}
      </div>
    `;
  }

  _renderPlaylistsView() {
    if (this.selectedPlaylist) {
      const pl = this.selectedPlaylist;
      const cover = pl.coverArt ? playerEngine.getCoverUrl(pl.coverArt, 360) : '';
      return html`
        <div class="view-pane">
          <div class="detail-head">
            <button type="button" class="ghost-btn" @click=${() => { this.selectedPlaylist = null; }}>
              <span class="ico-16">${iconBack()}</span>
              <span>${this.t('BACK_TO_LIST')}</span>
            </button>
          </div>
          <div class="collection-banner">
            <div class="banner-cover">
              ${cover ? html`<img src=${cover} alt="" />` : html`<div class="stage-art-empty">${iconPlaylist()}</div>`}
            </div>
            <div class="banner-info">
              <h2>${pl.name}</h2>
              <p>${pl.comment ? `${pl.comment} · ` : ''}${this.t('ALBUM_SONGS_COUNT', { count: pl.songs.length })}</p>
              <div class="banner-btns">
                <button type="button" class="accent-btn" @click=${() => playerEngine.playQueue(pl.songs, 0, true)}>
                  <span class="ico-15">${iconPlay()}</span>
                  <span>${this.t('PLAY_ALL')}</span>
                </button>
              </div>
            </div>
          </div>
          ${this._renderSongList(pl.songs)}
        </div>
      `;
    }

    return html`
      <div class="view-pane">
        <div class="view-header">
          <h2>${this.t('NAV_PLAYLISTS')}</h2>
          <button type="button" class="ghost-btn" @click=${() => this._loadViewData('playlists', true)}>
            <span class="ico-15">${iconRefresh()}</span>
            <span>${this.t('BTN_REFRESH')}</span>
          </button>
        </div>
        ${this.playlists.length === 0
    ? html`<div class="empty-box">${this.t('EMPTY_PLAYLISTS')}</div>`
    : html`
            <div class="card-grid">
              ${this.playlists.map((pl) => {
    const cover = pl.coverArt ? playerEngine.getCoverUrl(pl.coverArt, 300) : '';
    return html`
                  <div class="media-card" @click=${() => this._openPlaylistDetail(pl.id)}>
                    <div class="media-cover">
                      ${cover ? html`<img src=${cover} alt="" loading="lazy" />` : html`<div class="stage-art-empty">${iconPlaylist()}</div>`}
                      <span class="card-play-badge">${iconPlay()}</span>
                    </div>
                    <div class="media-title">${pl.name}</div>
                    <div class="media-sub">${this.t('PLAYLIST_SONGS_COUNT', { count: pl.songCount })}</div>
                  </div>
                `;
  })}
            </div>
          `}
      </div>
    `;
  }

  _renderContentBody() {
    if (!this.playerState.configured) {
      return html`
        <div class="unconfigured-center">
          <div class="unconf-icon">${iconMusicNote()}</div>
          <h2>${this.t('NOT_CONFIGURED_TITLE')}</h2>
          <p>${this.t('NOT_CONFIGURED_DESC')}</p>
          <button type="button" class="accent-btn" @click=${this._openConfigPage}>
            <span class="ico-15">${iconSettings()}</span>
            <span>${this.t('BTN_CONFIGURE')}</span>
          </button>
        </div>
      `;
    }

    if (this.activeView === 'now-playing') {
      return this._renderNowPlayingView();
    }

    if (this.loadingView) {
      return html`<div class="empty-box">${this.t('LOADING')}</div>`;
    }

    if (this.viewError) {
      return html`
        <div class="empty-box">
          <div>${this.viewError}</div>
          <button type="button" class="ghost-btn" @click=${() => this._loadViewData(this.activeView, true)}>
            ${this.t('BTN_RETRY')}
          </button>
        </div>
      `;
    }

    if (this.activeView === 'discover') {
      return html`
        <div class="view-pane">
          <div class="view-header">
            <h2>${this.t('NAV_DISCOVER')}</h2>
            <div class="header-actions">
              <button type="button" class="accent-btn" @click=${() => playerEngine.playQueue(this.discoverSongs, 0, true)}>
                <span class="ico-15">${iconPlay()}</span>
                <span>${this.t('PLAY_ALL')}</span>
              </button>
              <button type="button" class="ghost-btn" @click=${() => this._loadViewData('discover', true)}>
                <span class="ico-15">${iconRefresh()}</span>
                <span>${this.t('BTN_REFRESH')}</span>
              </button>
            </div>
          </div>
          ${this._renderSongList(this.discoverSongs)}
        </div>
      `;
    }

    if (this.activeView === 'starred') {
      return html`
        <div class="view-pane">
          <div class="view-header">
            <h2>${this.t('NAV_STARRED')}</h2>
            ${this.starredSongs.length
    ? html`
                <button type="button" class="accent-btn" @click=${() => playerEngine.playQueue(this.starredSongs, 0, true)}>
                  <span class="ico-15">${iconPlay()}</span>
                  <span>${this.t('PLAY_ALL')}</span>
                </button>
              `
    : ''}
          </div>
          ${this.starredSongs.length === 0
    ? html`<div class="empty-box">${this.t('EMPTY_STARRED')}</div>`
    : this._renderSongList(this.starredSongs)}
        </div>
      `;
    }

    if (this.activeView === 'albums') {
      return this._renderAlbumsView();
    }

    if (this.activeView === 'playlists') {
      return this._renderPlaylistsView();
    }

    if (this.activeView === 'search') {
      const hasResults = this.searchResults.songs.length > 0 || this.searchResults.albums.length > 0;
      return html`
        <div class="view-pane">
          <div class="search-bar-wrap">
            <span class="search-ico">${iconSearch()}</span>
            <input
              type="text"
              class="search-input"
              .value=${this.searchQuery}
              placeholder=${this.t('SEARCH_PLACEHOLDER')}
              @input=${this._handleSearchInput}
            />
          </div>
          ${!this.searchQuery.trim()
    ? html`<div class="empty-box">${this.t('SEARCH_PLACEHOLDER')}</div>`
    : (!hasResults
      ? html`<div class="empty-box">${this.t('SEARCH_EMPTY')}</div>`
      : html`
                ${this.searchResults.songs.length > 0 ? this._renderSongList(this.searchResults.songs) : ''}
              `)}
        </div>
      `;
    }

    return '';
  }

  _renderQueueDrawer() {
    if (!this.showQueueDrawer) return '';
    const { queue, currentIndex } = this.playerState;

    return html`
      <div class="drawer-backdrop" @click=${() => { this.showQueueDrawer = false; }}>
        <aside class="queue-drawer" @click=${(e) => e.stopPropagation()}>
          <div class="drawer-head">
            <h3>${this.t('QUEUE_TITLE')}</h3>
            <span class="drawer-count">${this.t('QUEUE_COUNT', { count: queue.length })}</span>
          </div>
          <div class="drawer-list">
            ${queue.map((song, idx) => {
    const isCurrent = idx === currentIndex;
    const thumb = playerEngine.getCoverUrl(song.coverArt, 96);
    return html`
                <div
                  class="drawer-item ${isCurrent ? 'current' : ''}"
                  @click=${() => playerEngine.playAt(idx, true)}
                >
                  <div class="drawer-thumb">
                    ${thumb ? html`<img src=${thumb} alt="" loading="lazy" />` : html`<span class="mini-ico">${iconMusicNote()}</span>`}
                  </div>
                  <div class="drawer-meta">
                    <div class="drawer-title">${song.title}</div>
                    <div class="drawer-artist">${song.artist || this.t('UNKNOWN_ARTIST')}</div>
                  </div>
                  <span class="song-dur">${formatTime(song.duration)}</span>
                </div>
              `;
  })}
          </div>
        </aside>
      </div>
    `;
  }

  render() {
    const theme = getGlassTheme(this.accentTheme);
    const {
      configured,
      currentTrack,
      coverUrl,
      isPlaying,
      currentTime,
      duration,
      volume,
      muted,
      playMode,
    } = this.playerState;
    const progress = (duration || currentTrack?.duration)
      ? Math.max(0, Math.min(100, (currentTime / (duration || currentTrack.duration)) * 100))
      : 0;
    const isLan = String(this.spCtx?.networkMode || '').toLowerCase() === 'lan' && Boolean(this.playerState.serverConfig?.lanUrl);

    return html`
      <div
        class="app-shell"
        style="
          --accent: ${theme.accent};
          --accent-rgb: ${theme.accentRgb};
          --accent-grad: ${theme.gradient};
        "
      >
        <div class="page-ambient ${isPlaying ? 'animating' : ''}">
          ${coverUrl && !this.coverFailed
    ? html`
              <div class="page-blob blob-1" style="background-image: url('${coverUrl}')"></div>
              <div class="page-blob blob-2" style="background-image: url('${coverUrl}')"></div>
            `
    : html`<div class="page-idle-glow"></div>`}
          <div class="page-scrim"></div>
        </div>

        <div class="app-layout">
          <aside class="sidebar">
            <div class="brand-box">
              <div class="brand-mark">${iconMusicNote()}</div>
              <div class="brand-text">
                <div class="brand-name">${this.t('APP_NAME')}</div>
                <div class="brand-status">
                  <span class="status-dot ${configured ? 'online' : ''}"></span>
                  <span>${configured ? (isLan ? this.t('NETWORK_LAN') : this.t('NETWORK_WAN')) : this.t('SERVER_OFFLINE')}</span>
                </div>
              </div>
            </div>

            <nav class="nav-list">
              <button type="button" class="nav-item ${this.activeView === 'now-playing' ? 'active' : ''}" @click=${() => this._switchView('now-playing')}>
                <span class="nav-ico">${iconSparkles()}</span>
                <span>${this.t('NAV_NOW_PLAYING')}</span>
              </button>
              <button type="button" class="nav-item ${this.activeView === 'discover' ? 'active' : ''}" @click=${() => this._switchView('discover')}>
                <span class="nav-ico">${iconMusicNote()}</span>
                <span>${this.t('NAV_DISCOVER')}</span>
              </button>
              <button type="button" class="nav-item ${this.activeView === 'starred' ? 'active' : ''}" @click=${() => this._switchView('starred')}>
                <span class="nav-ico">${iconHeart(false)}</span>
                <span>${this.t('NAV_STARRED')}</span>
              </button>
              <button type="button" class="nav-item ${this.activeView === 'albums' ? 'active' : ''}" @click=${() => this._switchView('albums')}>
                <span class="nav-ico">${iconDisc()}</span>
                <span>${this.t('NAV_ALBUMS')}</span>
              </button>
              <button type="button" class="nav-item ${this.activeView === 'playlists' ? 'active' : ''}" @click=${() => this._switchView('playlists')}>
                <span class="nav-ico">${iconPlaylist()}</span>
                <span>${this.t('NAV_PLAYLISTS')}</span>
              </button>
              <button type="button" class="nav-item ${this.activeView === 'search' ? 'active' : ''}" @click=${() => this._switchView('search')}>
                <span class="nav-ico">${iconSearch()}</span>
                <span>${this.t('NAV_SEARCH')}</span>
              </button>
            </nav>

            <div class="sidebar-footer">
              <button type="button" class="nav-item" @click=${this._openConfigPage}>
                <span class="nav-ico">${iconSettings()}</span>
                <span>${this.t('SETTINGS_SHORT')}</span>
              </button>
            </div>
          </aside>

          <main class="main-stage">
            ${this._renderContentBody()}
          </main>
        </div>

        <footer class="player-dock">
          <div class="dock-left" @click=${() => this._switchView('now-playing')}>
            <div class="dock-cover">
              ${coverUrl && !this.coverFailed
    ? html`<img src=${coverUrl} alt="" />`
    : html`<span class="mini-ico">${iconMusicNote()}</span>`}
            </div>
            <div class="dock-meta">
              ${renderMarquee(currentTrack?.title || this.t('APP_NAME'), 'dock-title')}
              ${renderMarquee(currentTrack?.artist || this.t('READY_TO_PLAY'), 'dock-artist')}
            </div>
            ${currentTrack
    ? html`
                <button
                  type="button"
                  class="row-btn heart ${currentTrack.starred ? 'starred' : ''}"
                  @click=${(e) => this._handleStarTrack(currentTrack, e)}
                >
                  ${iconHeart(Boolean(currentTrack.starred))}
                </button>
              `
    : ''}
          </div>

          <div class="dock-center">
            <div class="dock-buttons">
              <button type="button" class="dock-btn" @click=${() => playerEngine.cyclePlayMode()}>
                ${this._renderModeIcon(playMode)}
              </button>
              <button type="button" class="dock-btn" @click=${() => playerEngine.prev(true)}>
                ${iconPrev()}
              </button>
              <button type="button" class="dock-play ${isPlaying ? 'playing' : ''}" @click=${() => playerEngine.togglePlay()}>
                ${isPlaying ? iconPause() : iconPlay()}
              </button>
              <button type="button" class="dock-btn" @click=${() => playerEngine.next(true)}>
                ${iconNext()}
              </button>
            </div>
            <div class="dock-progress">
              <span class="time-txt">${formatTime(currentTime)}</span>
              <div class="dock-scrubber" @click=${this._handleSeekBarClick}>
                <div class="dock-track">
                  <div class="dock-fill" style="width: ${progress}%"></div>
                </div>
              </div>
              <span class="time-txt">${formatTime(duration || currentTrack?.duration || 0)}</span>
            </div>
          </div>

          <div class="dock-right">
            <button type="button" class="dock-btn" @click=${() => playerEngine.toggleMute()}>
              ${iconVolume(muted || volume === 0)}
            </button>
            <div class="vol-bar" @click=${this._handleVolumeClick}>
              <div class="vol-fill" style="width: ${muted ? 0 : Math.round(volume * 100)}%"></div>
            </div>
            <button
              type="button"
              class="dock-btn ${this.showQueueDrawer ? 'active' : ''}"
              title=${this.t('QUEUE_TITLE')}
              @click=${() => { this.showQueueDrawer = !this.showQueueDrawer; }}
            >
              ${iconQueue()}
            </button>
          </div>
        </footer>

        ${this._renderQueueDrawer()}
        ${this.toastMessage ? html`<div class="toast">${this.toastMessage}</div>` : ''}
      </div>
    `;
  }

  static styles = [
    marqueeStyles,
    css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
    }

    * {
      box-sizing: border-box;
    }

    .app-shell {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: #0a0d16;
      color: #f4f7ff;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'PingFang SC', 'Segoe UI', sans-serif;
    }

    /* ================= 全屏流体封面光晕背景 ================= */
    .page-ambient {
      position: absolute;
      inset: 0;
      z-index: 0;
      overflow: hidden;
      pointer-events: none;
    }

    .page-blob {
      position: absolute;
      background-size: cover;
      background-position: center;
      filter: blur(78px) saturate(1.85);
      opacity: 0.45;
      transition: background-image 1s ease;
    }

    .blob-1 {
      width: 85%;
      height: 85%;
      top: -22%;
      left: -15%;
      animation: pageDrift1 26s ease-in-out infinite alternate;
      animation-play-state: paused;
    }

    .blob-2 {
      width: 80%;
      height: 80%;
      bottom: -24%;
      right: -14%;
      opacity: 0.36;
      animation: pageDrift2 30s ease-in-out infinite alternate;
      animation-play-state: paused;
    }

    .page-ambient.animating .page-blob {
      animation-play-state: running;
    }

    .page-idle-glow {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 22% 24%, rgba(var(--accent-rgb), 0.24), transparent 50%),
        radial-gradient(circle at 78% 72%, rgba(99, 102, 241, 0.22), transparent 52%);
    }

    .page-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(145deg, rgba(10, 14, 24, 0.62), rgba(10, 14, 24, 0.78));
      backdrop-filter: blur(28px);
      -webkit-backdrop-filter: blur(28px);
    }

    @keyframes pageDrift1 {
      0% { transform: translate(0, 0) scale(1.05); }
      100% { transform: translate(8%, 7%) scale(1.18); }
    }

    @keyframes pageDrift2 {
      0% { transform: translate(0, 0) scale(1.06); }
      100% { transform: translate(-8%, -6%) scale(1.18); }
    }

    /* ================= 主布局 ================= */
    .app-layout {
      position: relative;
      z-index: 2;
      flex: 1;
      min-height: 0;
      display: flex;
    }

    .sidebar {
      width: 212px;
      flex-shrink: 0;
      padding: 18px 12px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      background: rgba(255, 255, 255, 0.04);
      border-right: 1px solid rgba(255, 255, 255, 0.09);
    }

    .brand-box {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 4px 8px;
    }

    .brand-mark {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: var(--accent-grad);
      color: #0b1120;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 6px 18px rgba(var(--accent-rgb), 0.35);
      flex-shrink: 0;
    }

    .brand-mark svg { width: 18px; height: 18px; }

    .brand-name {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.2px;
    }

    .brand-status {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      color: rgba(244, 247, 255, 0.62);
      margin-top: 2px;
    }

    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.35);
    }

    .status-dot.online {
      background: #34d399;
      box-shadow: 0 0 8px rgba(52, 211, 153, 0.7);
    }

    .nav-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
    }

    .nav-item {
      border: 1px solid transparent;
      background: transparent;
      color: rgba(244, 247, 255, 0.74);
      border-radius: 11px;
      padding: 9px 11px;
      font-size: 13px;
      font-weight: 550;
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
      text-align: left;
      transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
    }

    .nav-item:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }

    .nav-item.active {
      background: rgba(var(--accent-rgb), 0.16);
      border-color: rgba(var(--accent-rgb), 0.32);
      color: #ffffff;
    }

    .nav-item.active .nav-ico {
      color: var(--accent);
    }

    .nav-ico {
      width: 17px;
      height: 17px;
      display: inline-flex;
      flex-shrink: 0;
    }

    .nav-ico svg { width: 100%; height: 100%; }

    .sidebar-footer {
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      padding-top: 10px;
    }

    .main-stage {
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    /* ================= 沉浸播放 & 实时歌词舞台 ================= */
    .now-playing-stage {
      flex: 1;
      min-height: 0;
      padding: 28px 36px;
      display: grid;
      grid-template-columns: minmax(250px, 340px) minmax(0, 1fr);
      gap: 42px;
      align-items: center;
    }

    .stage-cover-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 18px;
    }

    .stage-art-frame {
      position: relative;
      width: 270px;
      height: 270px;
      border-radius: 22px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.08);
      box-shadow: 0 24px 56px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.18);
      transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.5s ease;
    }

    .stage-art-frame.playing {
      transform: scale(1.03);
      box-shadow: 0 28px 64px rgba(0, 0, 0, 0.56), 0 0 42px rgba(var(--accent-rgb), 0.25), 0 0 0 1px rgba(255, 255, 255, 0.24);
    }

    .stage-art-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .stage-art-sheen {
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.22) 0%, transparent 45%);
      pointer-events: none;
    }

    .stage-art-empty {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, rgba(var(--accent-rgb), 0.26), rgba(99, 102, 241, 0.32));
      color: rgba(255, 255, 255, 0.8);
    }

    .stage-art-empty svg { width: 42%; height: 42%; }

    .stage-meta {
      width: 100%;
      max-width: 300px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }

    .stage-title-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      max-width: 100%;
    }

    .stage-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .stage-artist {
      font-size: 13.5px;
      color: rgba(244, 247, 255, 0.68);
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .stage-lyrics-col {
      position: relative;
      height: 100%;
      min-height: 0;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      mask-image: linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%);
      -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%);
    }

    .stage-lyrics-scroll {
      position: relative;
      width: 100%;
      height: 100%;
      overflow-y: auto;
      overflow-x: hidden;
      scrollbar-width: none;
      -ms-overflow-style: none;
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 0 12px;
    }

    .stage-lyrics-scroll::-webkit-scrollbar { display: none; }

    .stage-lyrics-spacer { flex: 0 0 40%; }

    .stage-lyric-line {
      font-size: 18px;
      line-height: 1.5;
      color: rgba(244, 247, 255, 0.34);
      font-weight: 500;
      transform-origin: left center;
      transition: all 0.42s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .stage-lyric-line.seekable { cursor: pointer; }
    .stage-lyric-line.seekable:hover { color: rgba(244, 247, 255, 0.85); }
    .stage-lyric-line.near { color: rgba(244, 247, 255, 0.5); }
    .stage-lyric-line.far { color: rgba(244, 247, 255, 0.24); }
    .stage-lyric-line.active {
      color: #ffffff;
      font-size: 24px;
      font-weight: 700;
      transform: scale(1.02);
      text-shadow: 0 0 26px rgba(var(--accent-rgb), 0.55);
    }

    .stage-lyrics-empty {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      color: rgba(244, 247, 255, 0.56);
      font-size: 14px;
    }

    .empty-spark {
      width: 30px;
      height: 30px;
      color: var(--accent);
      opacity: 0.72;
    }

    .empty-spark svg { width: 100%; height: 100%; }

    /* ================= 曲库列表与网格 ================= */
    .view-pane {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 22px 26px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .view-pane::-webkit-scrollbar { width: 6px; }
    .view-pane::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.16);
      border-radius: 999px;
    }

    .view-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .view-header h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
    }

    .header-actions, .banner-btns {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .accent-btn, .ghost-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.16s ease, opacity 0.16s ease, background 0.16s ease;
    }

    .accent-btn {
      border: none;
      background: var(--accent-grad);
      color: #0b1120;
      box-shadow: 0 6px 18px rgba(var(--accent-rgb), 0.34);
    }

    .accent-btn:hover { transform: translateY(-1px); opacity: 0.95; }

    .ghost-btn {
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.08);
      color: #f4f7ff;
    }

    .ghost-btn:hover { background: rgba(255, 255, 255, 0.16); }

    .ico-15 { width: 15px; height: 15px; display: inline-flex; }
    .ico-16 { width: 16px; height: 16px; display: inline-flex; }
    .ico-15 svg, .ico-16 svg { width: 100%; height: 100%; }

    .pill-tabs {
      display: inline-flex;
      gap: 4px;
      padding: 3px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .pill-tab {
      border: none;
      background: transparent;
      color: rgba(244, 247, 255, 0.68);
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      cursor: pointer;
    }

    .pill-tab.active {
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
      font-weight: 600;
    }

    .song-table {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .song-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid transparent;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .song-row:hover {
      background: rgba(255, 255, 255, 0.09);
    }

    .song-row.active {
      background: rgba(var(--accent-rgb), 0.14);
      border-color: rgba(var(--accent-rgb), 0.3);
    }

    .song-idx {
      width: 24px;
      text-align: center;
      font-size: 12px;
      color: rgba(244, 247, 255, 0.5);
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }

    .eq-mini {
      display: inline-flex;
      align-items: flex-end;
      gap: 2px;
      height: 12px;
    }

    .eq-mini i {
      width: 2.5px;
      height: 10px;
      border-radius: 2px;
      background: var(--accent);
      animation: eqB 0.85s ease-in-out infinite;
    }

    .eq-mini i:nth-child(2) { animation-delay: 0.2s; }
    .eq-mini i:nth-child(3) { animation-delay: 0.4s; }

    @keyframes eqB {
      0%, 100% { height: 4px; }
      50% { height: 12px; }
    }

    .song-thumb {
      width: 40px;
      height: 40px;
      border-radius: 9px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .song-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .mini-ico { width: 18px; height: 18px; color: rgba(244, 247, 255, 0.6); }
    .mini-ico svg { width: 100%; height: 100%; }

    .song-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .song-title-line {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }

    .song-title {
      font-size: 13.5px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .song-row.active .song-title { color: var(--accent); }

    .song-sub {
      font-size: 11.5px;
      color: rgba(244, 247, 255, 0.58);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .quality-pill {
      flex-shrink: 0;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 650;
      color: var(--accent);
      background: rgba(var(--accent-rgb), 0.14);
      border: 1px solid rgba(var(--accent-rgb), 0.28);
    }

    .quality-pill.lg {
      padding: 3px 10px;
      font-size: 11px;
    }

    .song-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .row-btn {
      width: 28px;
      height: 28px;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: rgba(244, 247, 255, 0.65);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      transition: background 0.16s ease, color 0.16s ease;
    }

    .row-btn:hover { background: rgba(255, 255, 255, 0.12); color: #ffffff; }
    .row-btn svg { width: 15px; height: 15px; }
    .row-btn.lg { width: 32px; height: 32px; }
    .row-btn.lg svg { width: 18px; height: 18px; }
    .row-btn.heart.starred { color: #fb7185; }

    .song-dur {
      width: 40px;
      text-align: right;
      font-size: 11.5px;
      color: rgba(244, 247, 255, 0.5);
      font-variant-numeric: tabular-nums;
    }

    .card-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(146px, 1fr));
      gap: 16px;
    }

    .media-card {
      padding: 10px;
      border-radius: 15px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.09);
      cursor: pointer;
      transition: transform 0.2s ease, background 0.2s ease;
    }

    .media-card:hover {
      transform: translateY(-3px);
      background: rgba(255, 255, 255, 0.1);
    }

    .media-cover {
      position: relative;
      width: 100%;
      aspect-ratio: 1;
      border-radius: 11px;
      overflow: hidden;
      margin-bottom: 9px;
      background: rgba(255, 255, 255, 0.08);
    }

    .media-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .card-play-badge {
      position: absolute;
      right: 8px;
      bottom: 8px;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--accent-grad);
      color: #0b1120;
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transform: translateY(4px);
      transition: opacity 0.2s ease, transform 0.2s ease;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
    }

    .card-play-badge svg { width: 15px; height: 15px; }

    .media-card:hover .card-play-badge {
      opacity: 1;
      transform: translateY(0);
    }

    .media-title {
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .media-sub {
      font-size: 11.5px;
      color: rgba(244, 247, 255, 0.58);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
    }

    .collection-banner {
      display: flex;
      align-items: center;
      gap: 20px;
      padding: 16px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .banner-cover {
      width: 112px;
      height: 112px;
      border-radius: 14px;
      overflow: hidden;
      flex-shrink: 0;
    }

    .banner-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .banner-info h2 { margin: 0 0 6px; font-size: 20px; }
    .banner-info p { margin: 0 0 12px; font-size: 13px; color: rgba(244, 247, 255, 0.66); }

    .search-bar-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
    }

    .search-ico { width: 18px; height: 18px; color: rgba(244, 247, 255, 0.6); flex-shrink: 0; }
    .search-ico svg { width: 100%; height: 100%; }

    .search-input {
      flex: 1;
      border: none;
      background: transparent;
      color: #ffffff;
      font-size: 14px;
      outline: none;
    }

    .empty-box, .unconfigured-center {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      text-align: center;
      color: rgba(244, 247, 255, 0.62);
      padding: 24px;
    }

    .unconf-icon {
      width: 56px;
      height: 56px;
      border-radius: 18px;
      background: rgba(var(--accent-rgb), 0.18);
      color: var(--accent);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .unconf-icon svg { width: 28px; height: 28px; }
    .unconfigured-center h2 { margin: 0; color: #ffffff; font-size: 18px; }
    .unconfigured-center p { margin: 0; font-size: 13px; }

    /* ================= 底部悬浮毛玻璃播控栏 ================= */
    .player-dock {
      position: relative;
      z-index: 4;
      height: 76px;
      flex-shrink: 0;
      padding: 0 20px;
      display: grid;
      grid-template-columns: minmax(180px, 280px) minmax(240px, 1fr) minmax(150px, 220px);
      align-items: center;
      gap: 18px;
      background: rgba(15, 20, 34, 0.68);
      border-top: 1px solid rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
    }

    .dock-left {
      display: flex;
      align-items: center;
      gap: 11px;
      min-width: 0;
      cursor: pointer;
    }

    .dock-cover {
      width: 48px;
      height: 48px;
      border-radius: 10px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .dock-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .dock-meta {
      flex: 1;
      min-width: 0;
    }

    .dock-title {
      font-size: 13.5px;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .dock-artist {
      font-size: 11.5px;
      color: rgba(244, 247, 255, 0.62);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 2px;
    }

    .dock-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }

    .dock-buttons {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .dock-btn {
      width: 30px;
      height: 30px;
      border: none;
      border-radius: 50%;
      background: transparent;
      color: rgba(244, 247, 255, 0.78);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      transition: background 0.16s ease, color 0.16s ease;
    }

    .dock-btn:hover, .dock-btn.active {
      background: rgba(255, 255, 255, 0.14);
      color: #ffffff;
    }

    .dock-btn svg { width: 16px; height: 16px; }

    .dock-play {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.34);
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 0.18s ease, background 0.18s ease;
    }

    .dock-play:hover { transform: scale(1.06); }
    .dock-play.playing {
      background: var(--accent-grad);
      color: #0b1120;
      border-color: transparent;
      box-shadow: 0 6px 18px rgba(var(--accent-rgb), 0.42);
    }

    .dock-play svg { width: 17px; height: 17px; }

    .dock-progress {
      width: 100%;
      max-width: 480px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .time-txt {
      font-size: 10.5px;
      color: rgba(244, 247, 255, 0.56);
      font-variant-numeric: tabular-nums;
      min-width: 32px;
      text-align: center;
    }

    .dock-scrubber {
      flex: 1;
      padding: 4px 0;
      cursor: pointer;
    }

    .dock-track {
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.2);
      overflow: hidden;
    }

    .dock-fill {
      height: 100%;
      background: var(--accent-grad);
      border-radius: 999px;
    }

    .dock-right {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
    }

    .vol-bar {
      width: 82px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.2);
      cursor: pointer;
      overflow: hidden;
    }

    .vol-fill {
      height: 100%;
      background: var(--accent-grad);
    }

    /* ================= 队列抽屉与提示 ================= */
    .drawer-backdrop {
      position: absolute;
      inset: 0;
      z-index: 10;
      background: rgba(0, 0, 0, 0.36);
      display: flex;
      justify-content: flex-end;
    }

    .queue-drawer {
      width: 320px;
      height: calc(100% - 76px);
      background: rgba(15, 20, 34, 0.88);
      border-left: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(26px);
      -webkit-backdrop-filter: blur(26px);
      display: flex;
      flex-direction: column;
      padding: 16px;
    }

    .drawer-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }

    .drawer-head h3 { margin: 0; font-size: 15px; }
    .drawer-count { font-size: 11.5px; color: rgba(244, 247, 255, 0.56); }

    .drawer-list {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .drawer-item {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 6px 8px;
      border-radius: 10px;
      cursor: pointer;
    }

    .drawer-item:hover { background: rgba(255, 255, 255, 0.08); }
    .drawer-item.current { background: rgba(var(--accent-rgb), 0.16); }

    .drawer-thumb {
      width: 32px;
      height: 32px;
      border-radius: 7px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .drawer-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .drawer-meta { flex: 1; min-width: 0; }
    .drawer-title { font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .drawer-item.current .drawer-title { color: var(--accent); }
    .drawer-artist { font-size: 11px; color: rgba(244, 247, 255, 0.56); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .toast {
      position: absolute;
      left: 50%;
      bottom: 92px;
      transform: translateX(-50%);
      z-index: 20;
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(20, 26, 44, 0.9);
      border: 1px solid rgba(var(--accent-rgb), 0.4);
      color: #ffffff;
      font-size: 12.5px;
      backdrop-filter: blur(12px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
    }

    @media (max-width: 820px) {
      .sidebar { width: 164px; }
      .now-playing-stage {
        grid-template-columns: 1fr;
        padding: 18px 20px;
        gap: 18px;
      }
      .stage-art-frame { width: 180px; height: 180px; }
    }
  `,
  ];
}
