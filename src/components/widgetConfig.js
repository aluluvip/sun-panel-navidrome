/**
 * Navidrome 流体音乐小部件与服务器配置页
 */

import { SunPanelPageElement } from '@sun-panel/micro-app';
import { html, css } from 'lit';
import { isServerConfigured, navidromeApi } from '../utils/navidromeClient.js';
import { loadServerConfig, saveServerConfig } from '../utils/navidromeStore.js';
import { GLASS_THEMES } from '../utils/themes.js';

export class NavidromeWidgetConfig extends SunPanelPageElement {
  static properties = {
    spCtx: { type: Object, attribute: false },
    widgetInfo: { type: Object, attribute: false },
    // 服务器配置
    serverUrl: { type: String },
    lanUrl: { type: String },
    username: { type: String },
    password: { type: String },
    quality: { type: String },
    // 小部件外观配置
    useSystemBgColor: { type: Boolean },
    coverGlow: { type: Boolean },
    glowIntensity: { type: String },
    accentTheme: { type: String },
    defaultRightPanel: { type: String },
    showQualityBadge: { type: Boolean },
    // 状态
    testing: { type: Boolean },
    testStatus: { type: String },
    testMessage: { type: String },
    saving: { type: Boolean },
    saveFeedback: { type: String },
  };

  constructor() {
    super();
    this.widgetInfo = null;
    this.serverUrl = '';
    this.lanUrl = '';
    this.username = '';
    this.password = '';
    this.quality = 'raw';

    this.useSystemBgColor = true;
    this.coverGlow = true;
    this.glowIntensity = 'soft';
    this.accentTheme = 'aurora';
    this.defaultRightPanel = 'lyrics';
    this.showQualityBadge = true;

    this.testing = false;
    this.testStatus = '';
    this.testMessage = '';
    this.saving = false;
    this.saveFeedback = '';
  }

  async onInitialized(param) {
    this.widgetInfo = param?.widgetInfo || this.spCtx?.widgetInfo || null;
    const cfg = this.widgetInfo?.config || {};

    this.useSystemBgColor = cfg.useSystemBgColor !== false;
    this.coverGlow = cfg.coverGlow !== false;
    this.glowIntensity = cfg.glowIntensity === 'vivid' ? 'vivid' : 'soft';
    this.accentTheme = cfg.accentTheme || 'aurora';
    this.defaultRightPanel = cfg.defaultRightPanel === 'queue' ? 'queue' : 'lyrics';
    this.showQualityBadge = cfg.showQualityBadge !== false;

    const savedServer = await loadServerConfig(this.spCtx);
    this.serverUrl = savedServer.serverUrl || '';
    this.lanUrl = savedServer.lanUrl || '';
    this.username = savedServer.username || '';
    this.password = savedServer.password || '';
    this.quality = savedServer.quality || 'raw';
  }

  _buildServerDraft() {
    return {
      serverUrl: this.serverUrl.trim().replace(/\/+$/, ''),
      lanUrl: this.lanUrl.trim().replace(/\/+$/, ''),
      username: this.username.trim(),
      password: this.password,
      quality: this.quality,
    };
  }

  async _handleTestConnection() {
    const draft = this._buildServerDraft();
    if (!isServerConfigured(draft)) {
      this.testStatus = 'error';
      this.testMessage = this.t('CONFIG_ERR_REQUIRED');
      return;
    }

    this.testing = true;
    this.testStatus = '';
    this.testMessage = this.t('CONFIG_TESTING');

    try {
      const info = await navidromeApi.ping(this.spCtx, draft);
      this.testStatus = 'ok';
      this.testMessage = this.t('CONFIG_TEST_OK', {
        type: info.type,
        version: info.version,
        lyrics: info.hasSongLyrics ? this.t('CONFIG_YES') : this.t('CONFIG_NO'),
      });
    } catch (err) {
      this.testStatus = 'error';
      this.testMessage = this.t('CONFIG_TEST_FAIL', {
        error: err?.message || 'Unknown error',
      });
    } finally {
      this.testing = false;
    }
  }

  _openMainPlayer() {
    this.spCtx?.api?.window?.open({
      componentName: 'navidrome-main',
      title: this.t('APP_NAME'),
      customParam: {
        initialView: 'now-playing',
        accentTheme: this.accentTheme,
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

  async _handleSave() {
    if (this.saving) return;
    this.saving = true;
    this.saveFeedback = '';

    try {
      const draft = this._buildServerDraft();
      await saveServerConfig(this.spCtx, draft);

      if (this.widgetInfo && this.spCtx?.api?.widget?.save) {
        const rawBg = (this.widgetInfo.background || '').trim();
        const normalizedBg = rawBg.toLowerCase() === 'transparent' ? '' : rawBg;
        const nextWidgetInfo = {
          ...this.widgetInfo,
          background: normalizedBg,
          config: {
            ...(this.widgetInfo.config || {}),
            useSystemBgColor: this.useSystemBgColor,
            coverGlow: this.coverGlow,
            glowIntensity: this.glowIntensity,
            accentTheme: this.accentTheme,
            defaultRightPanel: this.defaultRightPanel,
            showQualityBadge: this.showQualityBadge,
          },
        };
        await this.spCtx.api.widget.save(nextWidgetInfo);
      }

      this.saveFeedback = this.t('CONFIG_SAVED_TOAST');
    } catch (err) {
      this.testStatus = 'error';
      this.testMessage = err?.message || 'Save failed';
    } finally {
      this.saving = false;
    }
  }

  render() {
    const darkMode = this.spCtx?.darkMode ?? false;
    const isEdit = Boolean(this.widgetInfo?.widgetId);
    const hasWidgetContext = Boolean(this.widgetInfo);

    return html`
      <div class="config-root ${darkMode ? 'dark' : 'light'}">
        <header class="header">
          <div class="header-text">
            <h1 class="title">${this.t('CONFIG_TITLE')}</h1>
            <p class="subtitle">${this.t('CONFIG_SUBTITLE')}</p>
          </div>
          <button type="button" class="btn-outline" @click=${this._openMainPlayer}>
            ${this.t('CONFIG_OPEN_PLAYER')}
          </button>
        </header>

        <div class="scroll-body">
          <section class="card">
            <div class="card-title">${this.t('CONFIG_SECTION_SERVER')}</div>

            <div class="field">
              <label for="nd-url">${this.t('CONFIG_SERVER_URL')}</label>
              <input
                id="nd-url"
                type="url"
                .value=${this.serverUrl}
                placeholder=${this.t('CONFIG_SERVER_URL_PLACEHOLDER')}
                @input=${(e) => { this.serverUrl = e.target.value; }}
              />
              <span class="field-hint">${this.t('CONFIG_SERVER_URL_HINT')}</span>
            </div>

            <div class="field">
              <label for="nd-lan">${this.t('CONFIG_LAN_URL')}</label>
              <input
                id="nd-lan"
                type="url"
                .value=${this.lanUrl}
                placeholder=${this.t('CONFIG_LAN_URL_PLACEHOLDER')}
                @input=${(e) => { this.lanUrl = e.target.value; }}
              />
            </div>

            <div class="grid-2">
              <div class="field">
                <label for="nd-user">${this.t('CONFIG_USERNAME')}</label>
                <input
                  id="nd-user"
                  type="text"
                  autocomplete="username"
                  .value=${this.username}
                  placeholder=${this.t('CONFIG_USERNAME_PLACEHOLDER')}
                  @input=${(e) => { this.username = e.target.value; }}
                />
              </div>

              <div class="field">
                <label for="nd-pass">${this.t('CONFIG_PASSWORD')}</label>
                <input
                  id="nd-pass"
                  type="password"
                  autocomplete="current-password"
                  .value=${this.password}
                  placeholder=${this.t('CONFIG_PASSWORD_PLACEHOLDER')}
                  @input=${(e) => { this.password = e.target.value; }}
                />
              </div>
            </div>

            <div class="field">
              <label for="nd-quality">${this.t('CONFIG_QUALITY')}</label>
              <select
                id="nd-quality"
                .value=${this.quality}
                @change=${(e) => { this.quality = e.target.value; }}
              >
                <option value="raw">${this.t('QUALITY_RAW')}</option>
                <option value="320">${this.t('QUALITY_320')}</option>
                <option value="192">${this.t('QUALITY_192')}</option>
                <option value="128">${this.t('QUALITY_128')}</option>
              </select>
            </div>

            <div class="test-row">
              <button
                type="button"
                class="btn-secondary"
                ?disabled=${this.testing}
                @click=${this._handleTestConnection}
              >
                ${this.testing ? this.t('CONFIG_TESTING') : this.t('CONFIG_TEST_CONN')}
              </button>
              ${this.testMessage
    ? html`<span class="test-msg ${this.testStatus}">${this.testMessage}</span>`
    : ''}
            </div>
          </section>

          <section class="card">
            <div class="card-title">${this.t('CONFIG_SECTION_APPEARANCE')}</div>

            <label class="toggle-row">
              <input
                type="checkbox"
                .checked=${this.useSystemBgColor}
                @change=${(e) => { this.useSystemBgColor = e.target.checked; }}
              />
              <span>${this.t('CONFIG_USE_SYSTEM_BG')}</span>
            </label>

            <label class="toggle-row">
              <input
                type="checkbox"
                .checked=${this.coverGlow}
                @change=${(e) => { this.coverGlow = e.target.checked; }}
              />
              <span>${this.t('CONFIG_COVER_GLOW')}</span>
            </label>

            <label class="toggle-row">
              <input
                type="checkbox"
                .checked=${this.showQualityBadge}
                @change=${(e) => { this.showQualityBadge = e.target.checked; }}
              />
              <span>${this.t('CONFIG_SHOW_QUALITY')}</span>
            </label>

            <div class="grid-2">
              <div class="field">
                <label for="nd-glow">${this.t('CONFIG_GLOW_INTENSITY')}</label>
                <select
                  id="nd-glow"
                  .value=${this.glowIntensity}
                  @change=${(e) => { this.glowIntensity = e.target.value; }}
                >
                  <option value="soft">${this.t('CONFIG_GLOW_SOFT')}</option>
                  <option value="vivid">${this.t('CONFIG_GLOW_VIVID')}</option>
                </select>
              </div>

              <div class="field">
                <label for="nd-panel">${this.t('CONFIG_DEFAULT_PANEL')}</label>
                <select
                  id="nd-panel"
                  .value=${this.defaultRightPanel}
                  @change=${(e) => { this.defaultRightPanel = e.target.value; }}
                >
                  <option value="lyrics">${this.t('CONFIG_PANEL_LYRICS')}</option>
                  <option value="queue">${this.t('CONFIG_PANEL_QUEUE')}</option>
                </select>
              </div>
            </div>

            <div class="field">
              <label>${this.t('CONFIG_ACCENT_COLOR')}</label>
              <div class="swatch-grid">
                ${Object.values(GLASS_THEMES).map((theme) => html`
                  <button
                    type="button"
                    class="swatch-item ${this.accentTheme === theme.id ? 'active' : ''}"
                    @click=${() => { this.accentTheme = theme.id; }}
                  >
                    <span class="swatch-dot" style="background: ${theme.gradient}"></span>
                    <span>${this.t(theme.labelKey)}</span>
                  </button>
                `)}
              </div>
            </div>
          </section>
        </div>

        <footer class="footer-bar">
          <span class="save-msg">${this.saveFeedback}</span>
          <button
            type="button"
            class="btn-primary"
            ?disabled=${this.saving}
            @click=${this._handleSave}
          >
            ${hasWidgetContext
    ? (isEdit ? this.t('CONFIG_BTN_SAVE') : this.t('CONFIG_BTN_CREATE'))
    : this.t('CONFIG_BTN_SAVE')}
          </button>
        </footer>
      </div>
    `;
  }

  static styles = css`
    :host {
      display: block;
      width: 100%;
      height: 100%;
      box-sizing: border-box;
    }

    * {
      box-sizing: border-box;
    }

    .config-root {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'PingFang SC', 'Segoe UI', sans-serif;
    }

    .config-root.light {
      color: #172033;
      --card-bg: rgba(255, 255, 255, 0.72);
      --card-border: rgba(23, 32, 51, 0.1);
      --input-bg: rgba(255, 255, 255, 0.88);
      --input-border: rgba(23, 32, 51, 0.16);
      --muted: rgba(23, 32, 51, 0.62);
      --footer-bg: rgba(246, 249, 255, 0.86);
    }

    .config-root.dark {
      color: #f3f6ff;
      --card-bg: rgba(255, 255, 255, 0.06);
      --card-border: rgba(255, 255, 255, 0.12);
      --input-bg: rgba(12, 18, 32, 0.72);
      --input-border: rgba(255, 255, 255, 0.16);
      --muted: rgba(243, 246, 255, 0.62);
      --footer-bg: rgba(13, 18, 32, 0.88);
    }

    .header {
      flex-shrink: 0;
      padding: 16px 20px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .title {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
    }

    .subtitle {
      margin: 3px 0 0;
      font-size: 12px;
      color: var(--muted);
    }

    .scroll-body {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 4px 20px 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .card {
      padding: 15px 16px;
      border-radius: 16px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      display: flex;
      flex-direction: column;
      gap: 11px;
    }

    .card-title {
      font-size: 13.5px;
      font-weight: 700;
      letter-spacing: 0.2px;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .field label {
      font-size: 12px;
      font-weight: 550;
      color: var(--muted);
    }

    .field input,
    .field select {
      width: 100%;
      padding: 9px 11px;
      border-radius: 10px;
      border: 1px solid var(--input-border);
      background: var(--input-bg);
      color: inherit;
      font-size: 13px;
      outline: none;
      transition: border-color 0.16s ease, box-shadow 0.16s ease;
    }

    .field input:focus,
    .field select:focus {
      border-color: #38e8d8;
      box-shadow: 0 0 0 3px rgba(56, 232, 216, 0.18);
    }

    .field-hint {
      font-size: 11px;
      color: var(--muted);
    }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .toggle-row {
      display: flex;
      align-items: center;
      gap: 9px;
      font-size: 13px;
      cursor: pointer;
    }

    .toggle-row input {
      width: 16px;
      height: 16px;
      accent-color: #2dd4bf;
      cursor: pointer;
    }

    .test-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 2px;
    }

    .test-msg {
      font-size: 12px;
      line-height: 1.35;
    }

    .test-msg.ok { color: #10b981; font-weight: 600; }
    .test-msg.error { color: #f43f5e; font-weight: 550; }

    .swatch-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 8px;
    }

    .swatch-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      padding: 8px 4px;
      border-radius: 12px;
      border: 1px solid var(--card-border);
      background: var(--input-bg);
      color: inherit;
      font-size: 11px;
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease;
    }

    .swatch-item:hover { transform: translateY(-1px); }

    .swatch-item.active {
      border-color: #38e8d8;
      box-shadow: 0 0 0 2px rgba(56, 232, 216, 0.25);
      font-weight: 600;
    }

    .swatch-dot {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.2);
    }

    .footer-bar {
      flex-shrink: 0;
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: var(--footer-bg);
      border-top: 1px solid var(--card-border);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
    }

    .save-msg {
      font-size: 12.5px;
      color: #10b981;
      font-weight: 600;
    }

    .btn-primary {
      border: none;
      border-radius: 11px;
      padding: 10px 22px;
      font-size: 13.5px;
      font-weight: 650;
      color: #0b1120;
      background: linear-gradient(135deg, #42f5e6 0%, #3b82f6 100%);
      box-shadow: 0 6px 18px rgba(56, 232, 216, 0.32);
      cursor: pointer;
      transition: transform 0.16s ease, opacity 0.16s ease;
    }

    .btn-primary:hover { transform: translateY(-1px); opacity: 0.96; }
    .btn-primary:disabled { opacity: 0.55; cursor: not-allowed; }

    .btn-secondary,
    .btn-outline {
      border: 1px solid var(--input-border);
      border-radius: 10px;
      padding: 8px 14px;
      font-size: 12.5px;
      font-weight: 600;
      background: var(--input-bg);
      color: inherit;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .btn-secondary:hover,
    .btn-outline:hover {
      border-color: #38e8d8;
    }
  `;
}
