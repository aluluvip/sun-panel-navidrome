/**
 * Navidrome 流体毛玻璃音乐小部件
 * 支持 1x1 / 1x2 / 2x1 / 2x2 / 2x4 / 4x4 / 1xfull 全 7 种尺寸
 * - 封面流光氛围引擎（Cover Ambient Fluid Glow）
 * - 2x4 默认右侧实时滚动同步歌词，一键切换待播队列
 * - 全局单例音频引擎，与主页面窗口状态实时同步
 */

import { SunPanelWidgetElement } from '@sun-panel/micro-app';
import { html, css } from 'lit';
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
  iconHeart,
  iconLibrary,
  iconLyrics,
  iconMusicNote,
  iconNext,
  iconPause,
  iconPlay,
  iconPrev,
  iconQueue,
  iconRefresh,
  iconRepeat,
  iconSettings,
  iconShuffle,
  iconSparkles,
  iconVolume,
} from '../utils/icons.js';

export class NavidromeWidget extends SunPanelWidgetElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
    playerState: { type: Object, attribute: false },
    rightTab: { type: String },
    coverFailed: { type: Boolean },
  };

  constructor() {
    super();
    this.playerState = playerEngine.getState();
    this.rightTab = '';
    this.coverFailed = false;
    this._unsubscribe = null;
    this._resizeObserver = null;
    this._lastCoverUrl = '';
    this._lastScrolledLyricKey = '';
    this._lastMarqueeSig = '';
  }

  onInitialized() {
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
    playerEngine.ensureInitialized(this.spCtx);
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
  }

  onNetworkModeChanged() {
    playerEngine.ensureInitialized(this.spCtx);
    this.requestUpdate();
  }

  updated() {
    this._syncLyricsScroll();
    this._checkMarquees();
  }

  _checkMarquees() {
    const gridSize = this.spCtx?.widgetInfo?.gridSize || '2x4';
    const cfg = this._getConfig();
    const tab = this._getActiveRightTab(cfg);
    const t = this.playerState?.currentTrack;
    const qLen = this.playerState?.queue?.length || 0;
    const qIdx = this.playerState?.currentIndex ?? -1;
    const sig = `${gridSize}|${tab}|${cfg.showQualityBadge}|${t?.id || ''}|${t?.title || ''}|${t?.artist || ''}|${t?.album || ''}|${qLen}|${qIdx}`;
    if (sig === this._lastMarqueeSig) return;
    this._lastMarqueeSig = sig;
    syncMarquees(this.renderRoot);
  }

  _getConfig() {
    const raw = this.spCtx?.widgetInfo?.config || {};
    return {
      useSystemBgColor: raw.useSystemBgColor !== false,
      coverGlow: raw.coverGlow !== false,
      glowIntensity: raw.glowIntensity === 'vivid' ? 'vivid' : 'soft',
      accentTheme: raw.accentTheme || 'aurora',
      defaultRightPanel: raw.defaultRightPanel === 'queue' ? 'queue' : 'lyrics',
      showQualityBadge: raw.showQualityBadge !== false,
    };
  }

  _getActiveRightTab(cfg) {
    return this.rightTab || cfg.defaultRightPanel || 'lyrics';
  }

  _syncLyricsScroll() {
    const scroller = this.renderRoot?.querySelector('.lyrics-scroll');
    if (!scroller) {
      this._lastScrolledLyricKey = '';
      return;
    }

    const state = this.playerState;
    const idx = state.activeLyricIndex;
    const tab = this._getActiveRightTab(this._getConfig());
    const key = `${state.currentTrack?.id || ''}|${tab}|${idx}|${state.lyrics?.lines?.length || 0}`;
    if (key === this._lastScrolledLyricKey) return;
    this._lastScrolledLyricKey = key;

    if (idx < 0 || !state.lyrics?.synced) {
      scroller.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const activeEl = scroller.querySelector(`.lyric-line[data-idx="${idx}"]`);
    if (!activeEl) return;
    const targetTop = Math.max(
      0,
      activeEl.offsetTop - (scroller.clientHeight - activeEl.clientHeight) / 2,
    );
    scroller.scrollTo({ top: targetTop, behavior: 'smooth' });
  }

  _openMainPage(initialView = 'now-playing') {
    this.spCtx?.api?.window?.open({
      componentName: 'navidrome-main',
      title: this.t('APP_NAME'),
      customParam: {
        initialView,
        accentTheme: this._getConfig().accentTheme,
      },
      windowConfig: {
        width: 1080,
        height: 700,
        showFullscreenBtn: true,
        resize: true,
        move: true,
        background: '#0b0e17',
        backgroundDark: '#0b0e17',
        headerTextColor: '#f3f6ff',
        headerTextColorDark: '#f3f6ff',
      },
    });
  }

  _openConfigPage() {
    this.spCtx?.api?.window?.open({
      componentName: 'navidrome-config',
      title: this.t('CONFIG_TITLE'),
      customParam: {
        fromWidget: true,
      },
      windowConfig: {
        width: 680,
        height: 680,
        resize: true,
        move: true,
      },
    });
  }

  _handleTogglePlay(e) {
    e?.stopPropagation();
    playerEngine.togglePlay();
  }

  _handlePrev(e) {
    e?.stopPropagation();
    playerEngine.prev(true);
  }

  _handleNext(e) {
    e?.stopPropagation();
    playerEngine.next(true);
  }

  _handleToggleStar(e) {
    e?.stopPropagation();
    playerEngine.toggleStar();
  }

  _handleCycleMode(e) {
    e?.stopPropagation();
    playerEngine.cyclePlayMode();
  }

  _handleSeekBarClick(e) {
    e.stopPropagation();
    const duration = this.playerState.duration || this.playerState.currentTrack?.duration || 0;
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    playerEngine.seek(ratio * duration);
  }

  _handleVolumeClick(e) {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    playerEngine.setVolume(ratio);
  }

  _handleLyricClick(line, e) {
    e.stopPropagation();
    if (typeof line.startMs === 'number') {
      playerEngine.seek(line.startMs / 1000);
      if (!this.playerState.isPlaying) {
        playerEngine.togglePlay();
      }
    }
  }

  _getProgressPercent() {
    const dur = this.playerState.duration || this.playerState.currentTrack?.duration || 0;
    if (!dur) return 0;
    return Math.max(0, Math.min(100, (this.playerState.currentTime / dur) * 100));
  }

  _getUpcomingQueue(limit = 4) {
    const { queue, currentIndex } = this.playerState;
    if (!queue.length) return [];
    const result = [];
    const total = Math.min(limit, queue.length);
    const start = currentIndex >= 0 ? currentIndex : 0;
    for (let i = 0; i < total; i += 1) {
      const idx = (start + i) % queue.length;
      result.push({ song: queue[idx], index: idx, isCurrent: idx === currentIndex });
    }
    return result;
  }

  _renderModeIcon(mode) {
    if (mode === 'shuffle') return iconShuffle();
    if (mode === 'single') return iconRepeat(true);
    return iconRepeat(false);
  }

  _getModeTitle(mode) {
    if (mode === 'shuffle') return this.t('MODE_SHUFFLE');
    if (mode === 'single') return this.t('MODE_SINGLE');
    return this.t('MODE_SEQUENCE');
  }

  _renderCover(sizeClass = '', clickable = true) {
    const { coverUrl, isPlaying } = this.playerState;
    const hasImg = Boolean(coverUrl && !this.coverFailed);

    return html`
      <div
        class="cover-box ${sizeClass} ${isPlaying ? 'playing' : ''}"
        @click=${clickable ? (e) => { e.stopPropagation(); this._openMainPage('now-playing'); } : null}
      >
        ${hasImg
    ? html`
            <img
              class="cover-img"
              src=${coverUrl}
              alt=""
              loading="eager"
              @error=${() => { this.coverFailed = true; }}
            />
          `
    : html`
            <div class="cover-placeholder">
              <span class="placeholder-icon">${iconMusicNote()}</span>
            </div>
          `}
        <div class="cover-sheen"></div>
      </div>
    `;
  }

  _renderAmbientLayer(cfg, theme, darkMode) {
    const { coverUrl, isPlaying } = this.playerState;
    const hasCover = Boolean(coverUrl && !this.coverFailed);
    const vivid = cfg.glowIntensity === 'vivid';
    const rawHostBg = (this.spCtx?.widgetInfo?.background || '').trim().toLowerCase();
    const hostIsTransparent = rawHostBg === 'transparent'
      || rawHostBg === 'rgba(0,0,0,0)'
      || rawHostBg === 'rgba(0, 0, 0, 0)';
    const hostDefaultBg = this.spCtx?.defaultBackgroundColor
      || (darkMode ? 'rgba(42, 42, 42, 0.42)' : 'rgba(255, 255, 255, 0.55)');

    if (!cfg.coverGlow) {
      if (cfg.useSystemBgColor) {
        return hostIsTransparent
          ? html`<div class="ambient-base" style="background: ${hostDefaultBg}"></div>`
          : '';
      }
      return html`<div class="ambient-base" style="background: ${darkMode ? theme.idleDark : theme.idleLight}"></div>`;
    }

    const baseOpacity = cfg.useSystemBgColor
      ? (vivid ? 0.56 : 0.34)
      : (vivid ? 0.78 : 0.55);

    return html`
      <div class="ambient-layer ${isPlaying ? 'animating' : ''}">
        ${!cfg.useSystemBgColor
    ? html`<div class="ambient-base" style="background: ${darkMode ? theme.idleDark : theme.idleLight}"></div>`
    : (hostIsTransparent
      ? html`<div class="ambient-base" style="background: ${hostDefaultBg}"></div>`
      : '')}
        <div class="ambient-accent-tint"></div>
        ${hasCover
    ? html`
            <div
              class="fluid-blob blob-a"
              style="background-image: url('${coverUrl}'); opacity: ${baseOpacity};"
            ></div>
            <div
              class="fluid-blob blob-b"
              style="background-image: url('${coverUrl}'); opacity: ${Math.min(0.85, baseOpacity * 0.85)};"
            ></div>
          `
    : html`
            <div class="fluid-orb orb-a"></div>
            <div class="fluid-orb orb-b"></div>
          `}
        <div class="glass-scrim ${cfg.useSystemBgColor ? 'system-scrim' : (darkMode ? 'dark-scrim' : 'light-scrim')}"></div>
      </div>
    `;
  }

  _renderSetupState(gridSize) {
    const { publicLocked, loadingLibrary } = this.playerState;
    const compact = gridSize === '1x1' || gridSize === '1x2' || gridSize === '2x1';

    if (loadingLibrary) {
      return html`
        <div class="state-center">
          <span class="state-icon pulse">${iconMusicNote()}</span>
          ${gridSize !== '1x1' ? html`<span class="state-title">${this.t('LOADING')}</span>` : ''}
        </div>
      `;
    }

    if (publicLocked) {
      return html`
        <div class="state-center">
          <span class="state-icon">${iconMusicNote()}</span>
          ${gridSize !== '1x1' ? html`<span class="state-sub">${this.t('PUBLIC_MODE_LOCKED')}</span>` : ''}
        </div>
      `;
    }

    return html`
      <div class="state-center clickable" @click=${() => this._openConfigPage()}>
        <span class="state-icon accent">${iconMusicNote()}</span>
        ${gridSize !== '1x1'
    ? html`
            <div class="state-title">${this.t('NOT_CONFIGURED_TITLE')}</div>
            ${!compact ? html`<div class="state-sub">${this.t('NOT_CONFIGURED_DESC')}</div>` : ''}
            <button type="button" class="glass-pill-btn" @click=${(e) => { e.stopPropagation(); this._openConfigPage(); }}>
              <span class="btn-ico">${iconSettings()}</span>
              <span>${this.t('BTN_CONFIGURE')}</span>
            </button>
          `
    : ''}
      </div>
    `;
  }

  _renderLyricsStage(compact = false) {
    const { lyrics, lyricsLoading, activeLyricIndex, currentTrack } = this.playerState;

    if (lyricsLoading) {
      return html`
        <div class="lyrics-empty">
          <span class="lyrics-muted-text">${this.t('LYRICS_LOADING')}</span>
        </div>
      `;
    }

    if (!lyrics?.lines?.length) {
      return html`
        <div class="lyrics-empty">
          <span class="lyrics-empty-icon">${iconSparkles()}</span>
          <span class="lyrics-muted-text">${currentTrack ? this.t('LYRICS_EMPTY') : this.t('READY_TO_PLAY')}</span>
        </div>
      `;
    }

    return html`
      <div class="lyrics-scroll ${compact ? 'compact' : 'immersive'}">
        ${lyrics.synced ? html`<div class="lyrics-spacer"></div>` : ''}
        ${lyrics.lines.map((line, idx) => {
    const isActive = lyrics.synced && idx === activeLyricIndex;
    const dist = lyrics.synced && activeLyricIndex >= 0 ? Math.abs(idx - activeLyricIndex) : 1;
    const distClass = !lyrics.synced
      ? 'plain'
      : (isActive ? 'active' : (dist === 1 ? 'near' : 'far'));
    const clickable = typeof line.startMs === 'number';
    return html`
            <div
              class="lyric-line ${distClass} ${clickable ? 'seekable' : ''}"
              data-idx=${idx}
              @click=${clickable ? (e) => this._handleLyricClick(line, e) : null}
            >
              ${line.text}
            </div>
          `;
  })}
        ${lyrics.synced ? html`<div class="lyrics-spacer"></div>` : ''}
      </div>
    `;
  }

  _renderQueueRows(limit = 3) {
    const items = this._getUpcomingQueue(limit);
    if (!items.length) {
      return html`
        <div class="lyrics-empty">
          <span class="lyrics-muted-text">${this.t('QUEUE_EMPTY')}</span>
        </div>
      `;
    }

    return html`
      <div class="queue-fixed-list">
        ${items.map(({ song, index, isCurrent }) => {
    const thumb = playerEngine.getCoverUrl(song.coverArt, 96);
    return html`
            <div
              class="queue-row ${isCurrent ? 'current' : ''}"
              @click=${(e) => { e.stopPropagation(); playerEngine.playAt(index, true); }}
            >
              <div class="queue-thumb">
                ${thumb ? html`<img src=${thumb} alt="" loading="lazy" />` : html`<span class="mini-note">${iconMusicNote()}</span>`}
                ${isCurrent && this.playerState.isPlaying
    ? html`<span class="eq-bars"><i></i><i></i><i></i></span>`
    : ''}
              </div>
              <div class="queue-meta">
                ${renderMarquee(song.title, 'queue-song-title hover-only')}
                ${renderMarquee(song.artist || this.t('UNKNOWN_ARTIST'), 'queue-song-artist hover-only')}
              </div>
              <span class="queue-dur">${formatTime(song.duration)}</span>
            </div>
          `;
  })}
      </div>
    `;
  }

  _render1x1() {
    const { currentTrack, isPlaying } = this.playerState;

    return html`
      <div
        class="layout-1x1"
        title=${currentTrack?.title || this.t('APP_NAME')}
        @click=${() => this._openMainPage('now-playing')}
      >
        <div class="bg-cover-1x1">
          ${this.playerState.coverUrl && !this.coverFailed
    ? html`<img src=${this.playerState.coverUrl} alt="" @error=${() => { this.coverFailed = true; }} />`
    : html`<div class="cover-placeholder full"><span class="placeholder-icon">${iconMusicNote()}</span></div>`}
          <div class="scrim-1x1"></div>
        </div>
        <button
          type="button"
          class="play-fab fab-1x1 ${isPlaying ? 'playing' : ''}"
          title=${isPlaying ? this.t('BTN_PAUSE') : this.t('BTN_PLAY')}
          @click=${this._handleTogglePlay}
        >
          ${isPlaying ? iconPause() : iconPlay()}
        </button>
      </div>
    `;
  }

  _render1x2() {
    const { currentTrack, isPlaying } = this.playerState;
    const tooltip = currentTrack
      ? `${currentTrack.title}${currentTrack.artist ? ` - ${currentTrack.artist}` : ''}`
      : this.t('APP_NAME');

    return html`
      <div class="layout-1x2" title=${tooltip} @click=${() => this._openMainPage('now-playing')}>
        ${this._renderCover('size-1x2', false)}
        <div class="controls-1x2">
          <button type="button" class="icon-btn sm" title=${this.t('BTN_PREV')} @click=${this._handlePrev}>
            ${iconPrev()}
          </button>
          <button type="button" class="play-fab md ${isPlaying ? 'playing' : ''}" title=${isPlaying ? this.t('BTN_PAUSE') : this.t('BTN_PLAY')} @click=${this._handleTogglePlay}>
            ${isPlaying ? iconPause() : iconPlay()}
          </button>
          <button type="button" class="icon-btn sm" title=${this.t('BTN_NEXT')} @click=${this._handleNext}>
            ${iconNext()}
          </button>
        </div>
      </div>
    `;
  }

  _render2x1() {
    const { currentTrack, isPlaying } = this.playerState;
    const progress = this._getProgressPercent();

    return html`
      <div class="layout-2x1" @click=${() => this._openMainPage('now-playing')}>
        ${this._renderCover('size-2x1', false)}
        <div class="meta-2x1">
          ${renderMarquee(currentTrack?.title || this.t('APP_NAME'), 'track-title s-2x1 centered')}
          ${renderMarquee(currentTrack?.artist || this.t('READY_TO_PLAY'), 'track-artist s-2x1 centered')}
        </div>
        <div class="scrubber-wrap compact" @click=${this._handleSeekBarClick}>
          <div class="scrubber-track">
            <div class="scrubber-fill" style="width: ${progress}%"></div>
          </div>
        </div>
        <div class="controls-2x1">
          <button type="button" class="icon-btn xs" title=${this.t('BTN_PREV')} @click=${this._handlePrev}>
            ${iconPrev()}
          </button>
          <button type="button" class="play-fab sm ${isPlaying ? 'playing' : ''}" title=${isPlaying ? this.t('BTN_PAUSE') : this.t('BTN_PLAY')} @click=${this._handleTogglePlay}>
            ${isPlaying ? iconPause() : iconPlay()}
          </button>
          <button type="button" class="icon-btn xs" title=${this.t('BTN_NEXT')} @click=${this._handleNext}>
            ${iconNext()}
          </button>
        </div>
      </div>
    `;
  }

  _render2x2(cfg) {
    const { currentTrack, isPlaying, currentTime, duration, playMode } = this.playerState;
    const progress = this._getProgressPercent();
    const quality = cfg.showQualityBadge ? formatQualityBadge(currentTrack) : '';

    return html`
      <div class="layout-2x2" @click=${() => this._openMainPage('now-playing')}>
        <div class="top-2x2">
          ${this._renderCover('size-2x2', false)}
          <div class="meta-2x2">
            <div class="title-heart-row">
              ${renderMarquee(currentTrack?.title || this.t('APP_NAME'), 'track-title s-2x2')}
              <button
                type="button"
                class="icon-btn heart-btn ${currentTrack?.starred ? 'starred' : ''}"
                title=${currentTrack?.starred ? this.t('BTN_UNSTAR') : this.t('BTN_STAR')}
                @click=${this._handleToggleStar}
              >
                ${iconHeart(Boolean(currentTrack?.starred))}
              </button>
            </div>
            ${renderMarquee(currentTrack?.artist || this.t('READY_TO_PLAY'), 'track-artist s-2x2')}
            ${quality ? html`<span class="quality-tag">${quality}</span>` : ''}
          </div>
        </div>

        <div class="progress-block">
          <div class="scrubber-wrap" @click=${this._handleSeekBarClick}>
            <div class="scrubber-track">
              <div class="scrubber-fill" style="width: ${progress}%">
                <span class="scrubber-thumb"></span>
              </div>
            </div>
          </div>
          <div class="time-row">
            <span>${formatTime(currentTime)}</span>
            <span>${formatTime(duration || currentTrack?.duration || 0)}</span>
          </div>
        </div>

        <div class="controls-bar">
          <button type="button" class="icon-btn xs" title=${this._getModeTitle(playMode)} @click=${this._handleCycleMode}>
            ${this._renderModeIcon(playMode)}
          </button>
          <button type="button" class="icon-btn sm" title=${this.t('BTN_PREV')} @click=${this._handlePrev}>
            ${iconPrev()}
          </button>
          <button type="button" class="play-fab md ${isPlaying ? 'playing' : ''}" title=${isPlaying ? this.t('BTN_PAUSE') : this.t('BTN_PLAY')} @click=${this._handleTogglePlay}>
            ${isPlaying ? iconPause() : iconPlay()}
          </button>
          <button type="button" class="icon-btn sm" title=${this.t('BTN_NEXT')} @click=${this._handleNext}>
            ${iconNext()}
          </button>
          <button type="button" class="icon-btn xs" title=${this.t('BTN_OPEN_LIBRARY')} @click=${(e) => { e.stopPropagation(); this._openMainPage('discover'); }}>
            ${iconLibrary()}
          </button>
        </div>
      </div>
    `;
  }

  _render2x4(cfg) {
    const { currentTrack, isPlaying, currentTime, duration, playMode } = this.playerState;
    const progress = this._getProgressPercent();
    const quality = cfg.showQualityBadge ? formatQualityBadge(currentTrack) : '';
    const activeTab = this._getActiveRightTab(cfg);

    return html`
      <div class="layout-2x4">
        <div class="pane-left-2x4" @click=${() => this._openMainPage('now-playing')}>
          <div class="hero-top-2x4">
            ${this._renderCover('size-2x4', false)}
            <div class="hero-meta-2x4">
              <div class="title-heart-row">
                ${renderMarquee(currentTrack?.title || this.t('APP_NAME'), 'track-title s-2x4')}
                <button
                  type="button"
                  class="icon-btn heart-btn ${currentTrack?.starred ? 'starred' : ''}"
                  title=${currentTrack?.starred ? this.t('BTN_UNSTAR') : this.t('BTN_STAR')}
                  @click=${this._handleToggleStar}
                >
                  ${iconHeart(Boolean(currentTrack?.starred))}
                </button>
              </div>
              ${renderMarquee(currentTrack?.artist || this.t('READY_TO_PLAY'), 'track-artist s-2x4')}
              <div class="badge-row">
                ${quality ? html`<span class="quality-tag">${quality}</span>` : ''}
                ${currentTrack?.album ? renderMarquee(currentTrack.album, 'album-caption') : ''}
              </div>
            </div>
          </div>

          <div class="progress-block">
            <div class="scrubber-wrap" @click=${this._handleSeekBarClick}>
              <div class="scrubber-track">
                <div class="scrubber-fill" style="width: ${progress}%">
                  <span class="scrubber-thumb"></span>
                </div>
              </div>
            </div>
            <div class="time-row">
              <span>${formatTime(currentTime)}</span>
              <span>${formatTime(duration || currentTrack?.duration || 0)}</span>
            </div>
          </div>

          <div class="controls-bar">
            <button type="button" class="icon-btn xs" title=${this._getModeTitle(playMode)} @click=${this._handleCycleMode}>
              ${this._renderModeIcon(playMode)}
            </button>
            <button type="button" class="icon-btn sm" title=${this.t('BTN_PREV')} @click=${this._handlePrev}>
              ${iconPrev()}
            </button>
            <button type="button" class="play-fab md ${isPlaying ? 'playing' : ''}" title=${isPlaying ? this.t('BTN_PAUSE') : this.t('BTN_PLAY')} @click=${this._handleTogglePlay}>
              ${isPlaying ? iconPause() : iconPlay()}
            </button>
            <button type="button" class="icon-btn sm" title=${this.t('BTN_NEXT')} @click=${this._handleNext}>
              ${iconNext()}
            </button>
            <button type="button" class="icon-btn xs" title=${this.t('BTN_OPEN_LIBRARY')} @click=${(e) => { e.stopPropagation(); this._openMainPage('discover'); }}>
              ${iconLibrary()}
            </button>
          </div>
        </div>

        <div class="pane-divider"></div>

        <div class="pane-right-2x4">
          <div class="pane-right-header">
            <span class="pane-eyebrow">
              ${activeTab === 'lyrics' ? this.t('TAB_LYRICS') : this.t('UP_NEXT')}
            </span>
            <div class="mini-switcher">
              <button
                type="button"
                class="seg-btn ${activeTab === 'lyrics' ? 'active' : ''}"
                title=${this.t('TAB_LYRICS')}
                @click=${(e) => { e.stopPropagation(); this.rightTab = 'lyrics'; }}
              >
                ${iconLyrics()}
              </button>
              <button
                type="button"
                class="seg-btn ${activeTab === 'queue' ? 'active' : ''}"
                title=${this.t('TAB_QUEUE')}
                @click=${(e) => { e.stopPropagation(); this.rightTab = 'queue'; }}
              >
                ${iconQueue()}
              </button>
            </div>
          </div>

          <div class="pane-right-body ${activeTab === 'lyrics' ? 'lyrics-masked' : ''}">
            ${activeTab === 'lyrics'
    ? this._renderLyricsStage(true)
    : this._renderQueueRows(3)}
          </div>
        </div>
      </div>
    `;
  }

  _render4x4(cfg) {
    const { currentTrack, isPlaying, currentTime, duration, playMode } = this.playerState;
    const progress = this._getProgressPercent();
    const quality = cfg.showQualityBadge ? formatQualityBadge(currentTrack) : '';
    const activeTab = this._getActiveRightTab(cfg);

    return html`
      <div class="layout-4x4">
        <div class="hero-4x4" @click=${() => this._openMainPage('now-playing')}>
          ${this._renderCover('size-4x4', false)}
          <div class="hero-meta-4x4">
            <div class="title-heart-row">
              ${renderMarquee(currentTrack?.title || this.t('APP_NAME'), 'track-title s-4x4')}
              <button
                type="button"
                class="icon-btn heart-btn ${currentTrack?.starred ? 'starred' : ''}"
                title=${currentTrack?.starred ? this.t('BTN_UNSTAR') : this.t('BTN_STAR')}
                @click=${this._handleToggleStar}
              >
                ${iconHeart(Boolean(currentTrack?.starred))}
              </button>
            </div>
            ${renderMarquee(currentTrack?.artist || this.t('READY_TO_PLAY'), 'track-artist s-4x4')}
            <div class="badge-row">
              ${quality ? html`<span class="quality-tag">${quality}</span>` : ''}
              ${currentTrack?.album ? renderMarquee(currentTrack.album, 'album-caption') : ''}
            </div>
            <div class="progress-block tight">
              <div class="scrubber-wrap" @click=${this._handleSeekBarClick}>
                <div class="scrubber-track">
                  <div class="scrubber-fill" style="width: ${progress}%">
                    <span class="scrubber-thumb"></span>
                  </div>
                </div>
              </div>
              <div class="time-row">
                <span>${formatTime(currentTime)}</span>
                <span>${formatTime(duration || currentTrack?.duration || 0)}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="stage-4x4">
          <div class="pane-right-header">
            <span class="pane-eyebrow">
              ${activeTab === 'lyrics' ? this.t('TAB_LYRICS') : this.t('UP_NEXT')}
            </span>
            <div class="mini-switcher">
              <button
                type="button"
                class="seg-btn ${activeTab === 'lyrics' ? 'active' : ''}"
                title=${this.t('TAB_LYRICS')}
                @click=${(e) => { e.stopPropagation(); this.rightTab = 'lyrics'; }}
              >
                ${iconLyrics()}
              </button>
              <button
                type="button"
                class="seg-btn ${activeTab === 'queue' ? 'active' : ''}"
                title=${this.t('TAB_QUEUE')}
                @click=${(e) => { e.stopPropagation(); this.rightTab = 'queue'; }}
              >
                ${iconQueue()}
              </button>
            </div>
          </div>
          <div class="stage-4x4-body ${activeTab === 'lyrics' ? 'lyrics-masked' : ''}">
            ${activeTab === 'lyrics'
    ? this._renderLyricsStage(false)
    : this._renderQueueRows(3)}
          </div>
        </div>

        <div class="dock-4x4">
          <div class="controls-bar">
            <button type="button" class="icon-btn xs" title=${this._getModeTitle(playMode)} @click=${this._handleCycleMode}>
              ${this._renderModeIcon(playMode)}
            </button>
            <button type="button" class="icon-btn sm" title=${this.t('BTN_PREV')} @click=${this._handlePrev}>
              ${iconPrev()}
            </button>
            <button type="button" class="play-fab md ${isPlaying ? 'playing' : ''}" title=${isPlaying ? this.t('BTN_PAUSE') : this.t('BTN_PLAY')} @click=${this._handleTogglePlay}>
              ${isPlaying ? iconPause() : iconPlay()}
            </button>
            <button type="button" class="icon-btn sm" title=${this.t('BTN_NEXT')} @click=${this._handleNext}>
              ${iconNext()}
            </button>
            <button type="button" class="icon-btn xs" title=${this.t('BTN_REFRESH')} @click=${(e) => { e.stopPropagation(); playerEngine.loadRandomMix(true); }}>
              ${iconRefresh()}
            </button>
          </div>
          <div class="quick-pills-4x4">
            <button type="button" class="quick-pill" @click=${() => this._openMainPage('discover')}>${this.t('NAV_DISCOVER')}</button>
            <button type="button" class="quick-pill" @click=${() => this._openMainPage('starred')}>${this.t('NAV_STARRED')}</button>
            <button type="button" class="quick-pill" @click=${() => this._openMainPage('playlists')}>${this.t('NAV_PLAYLISTS')}</button>
            <button type="button" class="quick-pill" @click=${() => this._openMainPage('albums')}>${this.t('NAV_ALBUMS')}</button>
          </div>
        </div>
      </div>
    `;
  }

  _render1xfull(cfg) {
    const {
      currentTrack,
      isPlaying,
      currentTime,
      duration,
      playMode,
      volume,
      muted,
      lyrics,
      activeLyricIndex,
    } = this.playerState;
    const progress = this._getProgressPercent();
    const quality = cfg.showQualityBadge ? formatQualityBadge(currentTrack) : '';

    let activeLyricText = '';
    let nextLyricText = '';
    if (lyrics?.lines?.length) {
      const idx = activeLyricIndex >= 0 ? activeLyricIndex : 0;
      activeLyricText = (lyrics.lines[idx]?.text || '').trim();
      for (let i = idx + 1; i < lyrics.lines.length; i += 1) {
        const candidate = (lyrics.lines[i]?.text || '').trim();
        if (candidate) {
          nextLyricText = candidate;
          break;
        }
      }
    }

    const artistText = currentTrack?.artist || this.t('READY_TO_PLAY');
    const subMeta = currentTrack?.album && currentTrack?.artist
      ? `${currentTrack.artist} · ${currentTrack.album}`
      : artistText;

    return html`
      <div class="layout-1xfull">
        <div class="full-left" @click=${() => this._openMainPage('now-playing')}>
          ${this._renderCover('size-1xfull', false)}
          <div class="full-meta">
            <div class="full-title-row">
              ${renderMarquee(currentTrack?.title || this.t('APP_NAME'), 'track-title s-1xfull hug')}
              ${quality ? html`<span class="quality-tag tiny">${quality}</span>` : ''}
            </div>
            ${renderMarquee(subMeta, 'track-artist s-1xfull')}
          </div>
        </div>

        <div class="full-center">
          <div class="full-controls">
            <button
              type="button"
              class="icon-btn heart-btn ${currentTrack?.starred ? 'starred' : ''}"
              title=${currentTrack?.starred ? this.t('BTN_UNSTAR') : this.t('BTN_STAR')}
              @click=${this._handleToggleStar}
            >
              ${iconHeart(Boolean(currentTrack?.starred))}
            </button>
            <button type="button" class="icon-btn sm" title=${this.t('BTN_PREV')} @click=${this._handlePrev}>
              ${iconPrev()}
            </button>
            <button type="button" class="play-fab full-fab ${isPlaying ? 'playing' : ''}" title=${isPlaying ? this.t('BTN_PAUSE') : this.t('BTN_PLAY')} @click=${this._handleTogglePlay}>
              ${isPlaying ? iconPause() : iconPlay()}
            </button>
            <button type="button" class="icon-btn sm" title=${this.t('BTN_NEXT')} @click=${this._handleNext}>
              ${iconNext()}
            </button>
            <button type="button" class="icon-btn xs" title=${this._getModeTitle(playMode)} @click=${this._handleCycleMode}>
              ${this._renderModeIcon(playMode)}
            </button>
          </div>
          <div class="full-scrubber-row">
            <span class="time-inline">${formatTime(currentTime)}</span>
            <div class="scrubber-wrap compact flex-1" @click=${this._handleSeekBarClick}>
              <div class="scrubber-track">
                <div class="scrubber-fill" style="width: ${progress}%">
                  <span class="scrubber-thumb"></span>
                </div>
              </div>
            </div>
            <span class="time-inline">${formatTime(duration || currentTrack?.duration || 0)}</span>
          </div>
        </div>

        <div class="full-right">
          <div class="full-lyrics" @click=${() => this._openMainPage('now-playing')}>
            <div class="full-lyric-active ${activeLyricText ? 'has-lyric' : ''}">
              ${activeLyricText || this.t('LYRICS_EMPTY')}
            </div>
            ${nextLyricText ? html`<div class="full-lyric-next">${nextLyricText}</div>` : ''}
          </div>
          <div class="full-divider"></div>
          <div class="full-tools">
            <div class="full-vol">
              <button type="button" class="icon-btn xs" @click=${(e) => { e.stopPropagation(); playerEngine.toggleMute(); }}>
                ${iconVolume(muted || volume === 0)}
              </button>
              <div class="vol-track" @click=${this._handleVolumeClick}>
                <div class="vol-fill" style="width: ${muted ? 0 : Math.round(volume * 100)}%"></div>
              </div>
            </div>
            <button
              type="button"
              class="glass-pill-btn sm full-lib-btn"
              title=${this.t('BTN_OPEN_LIBRARY')}
              @click=${(e) => { e.stopPropagation(); this._openMainPage('discover'); }}
            >
              <span class="btn-ico">${iconLibrary()}</span>
              <span class="full-lib-label">${this.t('BTN_OPEN_LIBRARY')}</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  render() {
    const darkMode = this.spCtx?.darkMode ?? true;
    const gridSize = this.spCtx?.widgetInfo?.gridSize || '2x4';
    const cfg = this._getConfig();
    const theme = getGlassTheme(cfg.accentTheme);
    const { configured, publicLocked, loadingLibrary, currentTrack } = this.playerState;

    const useLightInk = !cfg.useSystemBgColor && !darkMode && !cfg.coverGlow;
    const textPrimary = useLightInk ? '#151b26' : '#f8fbff';
    const textMuted = useLightInk ? 'rgba(21, 27, 38, 0.62)' : 'rgba(240, 246, 255, 0.68)';
    const surfaceBg = useLightInk ? 'rgba(21, 27, 38, 0.07)' : 'rgba(255, 255, 255, 0.11)';
    const surfaceHover = useLightInk ? 'rgba(21, 27, 38, 0.13)' : 'rgba(255, 255, 255, 0.2)';
    const borderHairline = useLightInk ? 'rgba(21, 27, 38, 0.1)' : 'rgba(255, 255, 255, 0.16)';

    const needsSetup = publicLocked || !configured || (loadingLibrary && !currentTrack);

    let body = '';
    if (needsSetup) {
      body = this._renderSetupState(gridSize);
    } else if (gridSize === '1x1') {
      body = this._render1x1();
    } else if (gridSize === '1x2') {
      body = this._render1x2();
    } else if (gridSize === '2x1') {
      body = this._render2x1();
    } else if (gridSize === '2x2') {
      body = this._render2x2(cfg);
    } else if (gridSize === '4x4') {
      body = this._render4x4(cfg);
    } else if (gridSize === '1xfull') {
      body = this._render1xfull(cfg);
    } else {
      body = this._render2x4(cfg);
    }

    return html`
      <div
        class="widget-shell size-${gridSize} ${cfg.useSystemBgColor ? 'system-bg' : ''} ${cfg.coverGlow ? 'has-glow' : 'no-glow'}"
        style="
          --accent: ${theme.accent};
          --accent-rgb: ${theme.accentRgb};
          --accent-grad: ${theme.gradient};
          --text-primary: ${textPrimary};
          --text-muted: ${textMuted};
          --glass-surface: ${surfaceBg};
          --glass-surface-hover: ${surfaceHover};
          --glass-border: ${borderHairline};
        "
      >
        ${gridSize !== '1x1' || needsSetup ? this._renderAmbientLayer(cfg, theme, darkMode) : ''}
        <div class="widget-content">
          ${body}
        </div>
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
      user-select: none;
      -webkit-user-select: none;
    }

    * {
      box-sizing: border-box;
    }

    .widget-shell {
      position: relative;
      width: 100%;
      height: 100%;
      overflow: hidden;
      color: var(--text-primary);
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'PingFang SC', 'Segoe UI', sans-serif;
      border-radius: inherit;
    }

    .widget-content {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
    }

    /* ================= 流体毛玻璃背景引擎 ================= */
    .ambient-layer {
      position: absolute;
      inset: 0;
      z-index: 0;
      overflow: hidden;
      pointer-events: none;
    }

    .ambient-base {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }

    .ambient-accent-tint {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 16% 18%, rgba(var(--accent-rgb), 0.28), transparent 56%),
        radial-gradient(circle at 86% 84%, rgba(99, 102, 241, 0.24), transparent 58%);
    }

    .fluid-blob {
      position: absolute;
      background-size: cover;
      background-position: center;
      filter: blur(44px) saturate(1.85);
      transition: background-image 0.9s ease, opacity 0.6s ease;
      will-change: transform;
    }

    .blob-a {
      width: 125%;
      height: 125%;
      top: -28%;
      left: -20%;
      animation: fluidDriftA 24s ease-in-out infinite alternate;
      animation-play-state: paused;
    }

    .blob-b {
      width: 115%;
      height: 115%;
      bottom: -32%;
      right: -18%;
      animation: fluidDriftB 28s ease-in-out infinite alternate;
      animation-play-state: paused;
    }

    .ambient-layer.animating .fluid-blob {
      animation-play-state: running;
    }

    .fluid-orb {
      position: absolute;
      border-radius: 50%;
      filter: blur(36px);
      opacity: 0.42;
    }

    .orb-a {
      width: 170px;
      height: 170px;
      top: -50px;
      left: -30px;
      background: rgba(var(--accent-rgb), 0.72);
    }

    .orb-b {
      width: 190px;
      height: 190px;
      bottom: -70px;
      right: -40px;
      background: rgba(99, 102, 241, 0.56);
    }

    .glass-scrim {
      position: absolute;
      inset: 0;
    }

    .glass-scrim.system-scrim {
      background: linear-gradient(
        135deg,
        rgba(11, 16, 28, 0.44) 0%,
        rgba(12, 17, 30, 0.58) 100%
      );
    }

    .glass-scrim.dark-scrim {
      background: linear-gradient(
        135deg,
        rgba(11, 15, 26, 0.46) 0%,
        rgba(13, 18, 32, 0.62) 100%
      );
    }

    .glass-scrim.light-scrim {
      background: linear-gradient(
        135deg,
        rgba(18, 24, 38, 0.36) 0%,
        rgba(18, 24, 38, 0.48) 100%
      );
    }

    @keyframes fluidDriftA {
      0% { transform: translate(0, 0) scale(1.06) rotate(0deg); }
      100% { transform: translate(7%, 6%) scale(1.18) rotate(8deg); }
    }

    @keyframes fluidDriftB {
      0% { transform: translate(0, 0) scale(1.08) rotate(0deg); }
      100% { transform: translate(-8%, -6%) scale(1.2) rotate(-10deg); }
    }

    /* ================= 通用封面与交互控件 ================= */
    .cover-box {
      position: relative;
      flex-shrink: 0;
      border-radius: 12px;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.08);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.26), 0 0 0 1px rgba(255, 255, 255, 0.14);
      transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease;
    }

    .has-glow .cover-box.playing {
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.36), 0 0 18px rgba(var(--accent-rgb), 0.22), 0 0 0 1px rgba(255, 255, 255, 0.2);
    }

    .cover-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .cover-sheen {
      position: absolute;
      inset: 0;
      background: linear-gradient(140deg, rgba(255, 255, 255, 0.22) 0%, transparent 46%);
      pointer-events: none;
    }

    .cover-placeholder {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, rgba(var(--accent-rgb), 0.36), rgba(99, 102, 241, 0.42));
      color: rgba(255, 255, 255, 0.88);
    }

    .cover-placeholder.full {
      width: 100%;
      height: 100%;
    }

    .placeholder-icon {
      width: 44%;
      height: 44%;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .placeholder-icon svg {
      width: 100%;
      height: 100%;
    }

    .track-title {
      font-weight: 650;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-shadow: 0 1px 8px rgba(0, 0, 0, 0.22);
      line-height: 1.25;
    }

    .track-artist {
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.25;
    }

    .title-heart-row {
      display: flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
    }

    .title-heart-row .track-title {
      flex: 1;
      width: auto;
      min-width: 0;
    }

    .badge-row {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      min-width: 0;
      margin-top: 2px;
    }

    .quality-tag {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 650;
      letter-spacing: 0.3px;
      color: var(--accent);
      background: rgba(var(--accent-rgb), 0.16);
      border: 1px solid rgba(var(--accent-rgb), 0.32);
    }

    .quality-tag.tiny {
      font-size: 9px;
      padding: 1px 5px;
    }

    .album-caption {
      flex: 1;
      width: auto;
      min-width: 0;
      font-size: 10.5px;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      opacity: 0.8;
    }

    /* 图标按钮与毛玻璃主播放键 */
    .icon-btn {
      border: none;
      background: transparent;
      color: var(--text-primary);
      opacity: 0.84;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      cursor: pointer;
      padding: 0;
      flex-shrink: 0;
      transition: transform 0.18s ease, background 0.18s ease, opacity 0.18s ease, color 0.18s ease;
    }

    .icon-btn:hover {
      opacity: 1;
      background: var(--glass-surface-hover);
      transform: scale(1.06);
    }

    .icon-btn:active {
      transform: scale(0.94);
    }

    .icon-btn.xs { width: 24px; height: 24px; }
    .icon-btn.xs svg { width: 14px; height: 14px; }

    .icon-btn.sm { width: 28px; height: 28px; }
    .icon-btn.sm svg { width: 16px; height: 16px; }

    .icon-btn.heart-btn {
      width: 24px;
      height: 24px;
      opacity: 0.72;
    }
    .icon-btn.heart-btn svg { width: 14px; height: 14px; }
    .icon-btn.heart-btn.starred {
      color: #fb7185;
      opacity: 1;
      filter: drop-shadow(0 0 6px rgba(251, 113, 133, 0.5));
    }

    .play-fab {
      border: 1px solid rgba(255, 255, 255, 0.28);
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      flex-shrink: 0;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.3);
      transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease, box-shadow 0.2s ease;
    }

    .play-fab:hover {
      background: rgba(255, 255, 255, 0.3);
      transform: scale(1.07);
    }

    .play-fab:active {
      transform: scale(0.94);
    }

    .play-fab.playing {
      background: var(--accent-grad);
      border-color: rgba(255, 255, 255, 0.36);
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.38);
    }

    .has-glow .play-fab.playing {
      box-shadow: 0 5px 16px rgba(var(--accent-rgb), 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.42);
    }

    .play-fab.sm { width: 32px; height: 32px; }
    .play-fab.sm svg { width: 15px; height: 15px; }

    .play-fab.md { width: 36px; height: 36px; }
    .play-fab.md svg { width: 17px; height: 17px; }

    /* 进度条 */
    .progress-block {
      display: flex;
      flex-direction: column;
      gap: 4px;
      width: 100%;
    }

    .progress-block.tight {
      gap: 3px;
      margin-top: 6px;
    }

    .scrubber-wrap {
      width: 100%;
      padding: 4px 0;
      cursor: pointer;
      display: flex;
      align-items: center;
    }

    .scrubber-wrap.compact {
      padding: 3px 0;
    }

    .scrubber-wrap.flex-1 {
      flex: 1;
      min-width: 60px;
    }

    .scrubber-track {
      width: 100%;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.18);
      overflow: visible;
      position: relative;
      transition: height 0.18s ease;
    }

    .scrubber-wrap:hover .scrubber-track {
      height: 6px;
    }

    .scrubber-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--accent-grad);
      position: relative;
    }

    .has-glow .scrubber-fill {
      box-shadow: 0 0 10px rgba(var(--accent-rgb), 0.55);
    }

    .scrubber-thumb {
      position: absolute;
      right: -3px;
      top: 50%;
      transform: translateY(-50%) scale(1);
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
      transition: transform 0.16s ease;
    }

    .has-glow .scrubber-thumb {
      box-shadow: 0 0 8px rgba(var(--accent-rgb), 0.85);
    }

    .scrubber-wrap:hover .scrubber-thumb {
      transform: translateY(-50%) scale(1.4);
    }

    .time-row {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }

    .controls-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      width: 100%;
    }

    /* ================= 未配置 / 加载状态 ================= */
    .state-center {
      width: 100%;
      height: 100%;
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 6px;
    }

    .state-center.clickable {
      cursor: pointer;
    }

    .state-icon {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.12);
      color: var(--text-primary);
    }

    .state-icon.accent {
      background: rgba(var(--accent-rgb), 0.18);
      color: var(--accent);
    }

    .state-icon svg {
      width: 18px;
      height: 18px;
    }

    .state-icon.pulse {
      animation: softPulse 1.5s ease-in-out infinite;
    }

    @keyframes softPulse {
      0%, 100% { opacity: 0.55; transform: scale(0.96); }
      50% { opacity: 1; transform: scale(1.04); }
    }

    .state-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .state-sub {
      font-size: 11px;
      color: var(--text-muted);
      line-height: 1.35;
    }

    .glass-pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(255, 255, 255, 0.14);
      color: var(--text-primary);
      font-size: 11.5px;
      font-weight: 550;
      cursor: pointer;
      transition: background 0.18s ease, transform 0.16s ease;
    }

    .glass-pill-btn:hover {
      background: rgba(255, 255, 255, 0.24);
      transform: translateY(-1px);
    }

    .glass-pill-btn.sm {
      padding: 5px 10px;
      font-size: 11px;
    }

    .btn-ico {
      width: 13px;
      height: 13px;
      display: inline-flex;
    }

    .btn-ico svg {
      width: 100%;
      height: 100%;
    }

    /* ================= 1x1 迷你封面钮 ================= */
    .layout-1x1 {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .bg-cover-1x1 {
      position: absolute;
      inset: 0;
    }

    .bg-cover-1x1 img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .scrim-1x1 {
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at center, rgba(10, 14, 24, 0.18) 0%, rgba(10, 14, 24, 0.62) 100%);
    }

    .fab-1x1 {
      position: relative;
      z-index: 2;
      width: 38px;
      height: 38px;
    }

    .fab-1x1 svg {
      width: 17px;
      height: 17px;
    }

    /* ================= 1x2 横条播放器 ================= */
    .layout-1x2 {
      position: relative;
      width: 100%;
      height: 100%;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
    }

    .cover-box.size-1x2 {
      width: 52px;
      height: 52px;
      border-radius: 12px;
    }

    .controls-1x2 {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-width: 0;
    }

    /* ================= 2x1 竖版专辑卡 ================= */
    .layout-2x1 {
      width: 100%;
      height: 100%;
      padding: 12px 10px 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      cursor: pointer;
    }

    .cover-box.size-2x1 {
      width: 58px;
      height: 58px;
      border-radius: 13px;
    }

    .meta-2x1 {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .track-title.s-2x1 {
      font-size: 12px;
    }

    .track-artist.s-2x1 {
      font-size: 10.5px;
    }

    .controls-2x1 {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
      width: 100%;
      padding: 0 4px;
    }

    .controls-2x1 .icon-btn.xs {
      width: 18px;
      height: 18px;
    }

    .controls-2x1 .icon-btn.xs svg {
      width: 11px;
      height: 11px;
    }

    .controls-2x1 .play-fab.sm {
      width: 26px;
      height: 26px;
    }

    .controls-2x1 .play-fab.sm svg {
      width: 12px;
      height: 12px;
    }

    /* ================= 2x2 质感主控卡 ================= */
    .layout-2x2 {
      width: 100%;
      height: 100%;
      padding: 14px 14px 12px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      cursor: pointer;
    }

    .top-2x2 {
      display: flex;
      align-items: center;
      gap: 11px;
      min-width: 0;
    }

    .cover-box.size-2x2 {
      width: 62px;
      height: 62px;
      border-radius: 13px;
    }

    .meta-2x2 {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 3px;
    }

    .meta-2x2 .title-heart-row {
      width: 100%;
    }

    .track-title.s-2x2 {
      font-size: 14px;
    }

    .track-artist.s-2x2 {
      font-size: 11.5px;
      width: 100%;
    }

    /* ================= 2x4 旗舰流体歌词卡片 ================= */
    .layout-2x4 {
      width: 100%;
      height: 100%;
      padding: 13px 15px;
      display: flex;
      align-items: stretch;
      gap: 14px;
    }

    .pane-left-2x4 {
      flex: 0 0 46%;
      min-width: 180px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      cursor: pointer;
    }

    .hero-top-2x4 {
      display: flex;
      align-items: center;
      gap: 11px;
      min-width: 0;
    }

    .cover-box.size-2x4 {
      width: 66px;
      height: 66px;
      border-radius: 13px;
    }

    .hero-meta-2x4 {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .track-title.s-2x4 {
      font-size: 14.5px;
    }

    .track-artist.s-2x4 {
      font-size: 12px;
    }

    .pane-divider {
      width: 1px;
      align-self: stretch;
      margin: 4px 0;
      background: linear-gradient(
        180deg,
        transparent 0%,
        var(--glass-border) 22%,
        var(--glass-border) 78%,
        transparent 100%
      );
      flex-shrink: 0;
    }

    .pane-right-2x4 {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .pane-right-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
    }

    .pane-eyebrow {
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      color: var(--text-muted);
    }

    .mini-switcher {
      display: inline-flex;
      padding: 2px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.12);
      gap: 2px;
    }

    .seg-btn {
      width: 24px;
      height: 20px;
      border: none;
      border-radius: 999px;
      background: transparent;
      color: var(--text-muted);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      transition: background 0.18s ease, color 0.18s ease;
    }

    .seg-btn svg {
      width: 13px;
      height: 13px;
    }

    .seg-btn.active {
      background: rgba(255, 255, 255, 0.22);
      color: var(--text-primary);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
    }

    .pane-right-body {
      flex: 1;
      min-height: 0;
      position: relative;
      overflow: hidden;
    }

    .lyrics-masked {
      mask-image: linear-gradient(180deg, transparent 0%, #000 18%, #000 82%, transparent 100%);
      -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 18%, #000 82%, transparent 100%);
    }

    /* ================= 实时滚动同步歌词舞台 ================= */
    .lyrics-scroll {
      position: relative;
      width: 100%;
      height: 100%;
      overflow-y: auto;
      overflow-x: hidden;
      scrollbar-width: none;
      -ms-overflow-style: none;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 2px 4px;
    }

    .lyrics-scroll::-webkit-scrollbar {
      display: none;
    }

    .lyrics-spacer {
      flex: 0 0 38%;
    }

    .lyric-line {
      font-size: 12.5px;
      line-height: 1.42;
      color: var(--text-primary);
      opacity: 0.34;
      transform-origin: left center;
      transition: opacity 0.38s ease, transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), font-size 0.3s ease, text-shadow 0.38s ease;
      word-break: break-word;
    }

    .lyric-line.seekable {
      cursor: pointer;
    }

    .lyric-line.seekable:hover {
      opacity: 0.85;
    }

    .lyric-line.near {
      opacity: 0.48;
    }

    .lyric-line.far {
      opacity: 0.24;
    }

    .lyric-line.plain {
      opacity: 0.76;
    }

    .lyric-line.active {
      opacity: 1;
      font-size: 14px;
      font-weight: 650;
      transform: scale(1.02);
      text-shadow: 0 0 18px rgba(var(--accent-rgb), 0.55), 0 1px 6px rgba(0, 0, 0, 0.28);
    }

    .lyrics-scroll.immersive {
      align-items: center;
      text-align: center;
      gap: 10px;
      padding: 4px 8px;
    }

    .lyrics-scroll.immersive .lyric-line {
      font-size: 13.5px;
      transform-origin: center center;
    }

    .lyrics-scroll.immersive .lyric-line.active {
      font-size: 16px;
      font-weight: 700;
      transform: scale(1.03);
    }

    .lyrics-empty {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      text-align: center;
      padding: 8px;
    }

    .lyrics-empty-icon {
      width: 22px;
      height: 22px;
      color: var(--accent);
      opacity: 0.72;
    }

    .lyrics-empty-icon svg {
      width: 100%;
      height: 100%;
    }

    .lyrics-muted-text {
      font-size: 12px;
      color: var(--text-muted);
    }

    /* ================= 待播固定列表（零滚动条） ================= */
    .queue-fixed-list {
      width: 100%;
      height: 100%;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: repeat(3, minmax(0, 1fr));
      gap: 6px;
      overflow: hidden;
    }

    .queue-row {
      min-width: 0;
      min-height: 0;
      height: 100%;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 8px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid transparent;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .queue-row:hover {
      background: rgba(255, 255, 255, 0.13);
    }

    .queue-row.current {
      background: rgba(var(--accent-rgb), 0.16);
      border-color: rgba(var(--accent-rgb), 0.3);
    }

    .queue-thumb {
      position: relative;
      width: 28px;
      height: 28px;
      border-radius: 7px;
      overflow: hidden;
      flex-shrink: 0;
      background: rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .queue-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .mini-note {
      width: 13px;
      height: 13px;
      color: var(--text-muted);
    }

    .mini-note svg {
      width: 100%;
      height: 100%;
    }

    .eq-bars {
      position: absolute;
      inset: 0;
      background: rgba(10, 14, 24, 0.56);
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 2px;
      padding-bottom: 5px;
    }

    .eq-bars i {
      display: block;
      width: 2.5px;
      height: 10px;
      border-radius: 2px;
      background: var(--accent);
      animation: eqBounce 0.9s ease-in-out infinite;
    }

    .eq-bars i:nth-child(2) { animation-delay: 0.2s; }
    .eq-bars i:nth-child(3) { animation-delay: 0.4s; }

    @keyframes eqBounce {
      0%, 100% { height: 4px; }
      50% { height: 13px; }
    }

    .queue-meta {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .queue-song-title {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.2;
    }

    .queue-row.current .queue-song-title {
      color: var(--accent);
    }

    .queue-song-artist {
      font-size: 10px;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.2;
    }

    .queue-dur {
      font-size: 10px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }

    /* ================= 4x4 桌面音乐画报 ================= */
    .layout-4x4 {
      width: 100%;
      height: 100%;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .hero-4x4 {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-shrink: 0;
      cursor: pointer;
    }

    .cover-box.size-4x4 {
      width: 84px;
      height: 84px;
      border-radius: 16px;
    }

    .hero-meta-4x4 {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .track-title.s-4x4 {
      font-size: 17px;
    }

    .track-artist.s-4x4 {
      font-size: 12.5px;
    }

    .stage-4x4 {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 0;
      background: transparent;
      border: none;
    }

    .stage-4x4-body {
      position: relative;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    .stage-4x4 .queue-row {
      background: transparent;
      border-color: transparent;
      padding: 4px 6px;
    }

    .stage-4x4 .queue-row:hover {
      background: rgba(255, 255, 255, 0.08);
    }

    .stage-4x4 .queue-row.current {
      background: rgba(var(--accent-rgb), 0.11);
      border-color: transparent;
    }

    .dock-4x4 {
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .quick-pills-4x4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
    }

    .quick-pill {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-primary);
      border-radius: 9px;
      padding: 6px 4px;
      font-size: 11px;
      font-weight: 550;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: background 0.18s ease, border-color 0.18s ease;
    }

    .quick-pill:hover {
      background: rgba(var(--accent-rgb), 0.2);
      border-color: rgba(var(--accent-rgb), 0.42);
    }

    /* ================= 1xfull 全宽对称三栏音轨条 ================= */
    .layout-1xfull {
      container-type: inline-size;
      container-name: full-bar;
      width: 100%;
      height: 100%;
      padding: 8px 18px;
      display: grid;
      grid-template-columns: minmax(180px, 1fr) minmax(260px, 380px) minmax(180px, 1fr);
      align-items: center;
      gap: 20px;
    }

    .full-left {
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 12px;
      cursor: pointer;
    }

    .cover-box.size-1xfull {
      width: 52px;
      height: 52px;
      border-radius: 12px;
    }

    .full-meta {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 3px;
    }

    .full-title-row {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }

    .track-title.s-1xfull {
      flex: 0 1 auto;
      min-width: 0;
      font-size: 14px;
    }

    .track-artist.s-1xfull {
      font-size: 11.5px;
    }

    .full-center {
      width: 100%;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
    }

    .full-controls {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }

    .play-fab.full-fab {
      width: 30px;
      height: 30px;
    }

    .play-fab.full-fab svg {
      width: 14px;
      height: 14px;
    }

    .full-scrubber-row {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .time-inline {
      font-size: 10px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
      min-width: 28px;
    }

    .time-inline:first-child {
      text-align: right;
    }

    .full-right {
      min-width: 0;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 12px;
    }

    .full-lyrics {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      justify-content: center;
      gap: 2px;
      cursor: pointer;
    }

    .full-lyric-active {
      max-width: 100%;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.28;
    }

    .full-lyric-active.has-lyric {
      color: var(--text-primary);
    }

    .has-glow .full-lyric-active.has-lyric {
      text-shadow: 0 0 14px rgba(var(--accent-rgb), 0.45);
    }

    .full-lyric-next {
      max-width: 100%;
      font-size: 11px;
      color: var(--text-muted);
      opacity: 0.58;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      line-height: 1.25;
    }

    .full-divider {
      width: 1px;
      height: 30px;
      background: linear-gradient(
        180deg,
        transparent 0%,
        var(--glass-border) 20%,
        var(--glass-border) 80%,
        transparent 100%
      );
      flex-shrink: 0;
    }

    .full-tools {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }

    .full-vol {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .vol-track {
      width: 56px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.22);
      cursor: pointer;
      overflow: hidden;
    }

    .vol-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--accent-grad);
    }

    @container full-bar (max-width: 920px) {
      .vol-track {
        display: none;
      }
      .full-lib-label {
        display: none;
      }
      .full-lib-btn {
        padding: 6px 8px;
      }
    }

    @container full-bar (max-width: 720px) {
      .layout-1xfull {
        grid-template-columns: minmax(150px, 1fr) minmax(220px, 300px) auto;
        gap: 12px;
      }
      .full-lyrics,
      .full-divider {
        display: none;
      }
    }
  `,
  ];
}
