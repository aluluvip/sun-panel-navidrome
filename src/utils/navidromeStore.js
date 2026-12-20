/**
 * Navidrome 配置与播放偏好存储层
 * - 服务器凭据保存在 Sun-Panel dataNode.user（isPublic: false，多用户完全隔离）
 * - 轻量播放偏好（音量、播放模式）保存在 localCache.user
 * - 严格遵守 Sun-Panel 微应用规范，仅使用官方 dataNode / localCache 与模块内订阅机制
 */

const NODE_NAME = 'navidrome';
const SERVER_CONFIG_KEY = 'server_config';
const PLAYBACK_PREF_KEY = 'navidrome_playback_pref';

export const DEFAULT_SERVER_CONFIG = {
  serverUrl: '',
  lanUrl: '',
  username: '',
  password: '',
  quality: 'raw',
};

let memoryServerConfig = null;
let memoryPlaybackPref = {
  volume: 0.85,
  playMode: 'sequence',
};

const configListeners = new Set();

export function subscribeConfigChanged(listener) {
  if (typeof listener !== 'function') return () => {};
  configListeners.add(listener);
  return () => {
    configListeners.delete(listener);
  };
}

function notifyConfigChanged(config) {
  configListeners.forEach((listener) => {
    try {
      listener(config);
    } catch {
      // Ignore subscriber error
    }
  });
}

export function isPublicMode(spCtx) {
  return spCtx && typeof spCtx.role === 'number' && spCtx.role === 0;
}

export function sanitizeServerConfig(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SERVER_CONFIG };
  }
  return {
    serverUrl: String(raw.serverUrl || '').trim().replace(/\/+$/, ''),
    lanUrl: String(raw.lanUrl || '').trim().replace(/\/+$/, ''),
    username: String(raw.username || '').trim(),
    password: String(raw.password || ''),
    quality: ['raw', '320', '192', '128'].includes(raw.quality) ? raw.quality : 'raw',
  };
}

export async function loadServerConfig(spCtx) {
  if (isPublicMode(spCtx)) {
    return { ...DEFAULT_SERVER_CONFIG };
  }

  const userNode = spCtx?.api?.dataNode?.user;
  if (userNode?.getByKey) {
    try {
      const stored = await userNode.getByKey(NODE_NAME, SERVER_CONFIG_KEY);
      if (stored && typeof stored === 'object') {
        const clean = sanitizeServerConfig(stored);
        memoryServerConfig = clean;
        return clean;
      }
    } catch {
      // Fall through to memory fallback
    }
  }

  if (memoryServerConfig) {
    return { ...memoryServerConfig };
  }

  return { ...DEFAULT_SERVER_CONFIG };
}

export async function saveServerConfig(spCtx, rawConfig) {
  const clean = sanitizeServerConfig(rawConfig);
  memoryServerConfig = clean;

  const userNode = spCtx?.api?.dataNode?.user;
  if (userNode?.setByKey && !isPublicMode(spCtx)) {
    await userNode.setByKey(NODE_NAME, SERVER_CONFIG_KEY, clean);
  }

  notifyConfigChanged(clean);
  return clean;
}

export async function loadPlaybackPref(spCtx) {
  const cache = spCtx?.api?.localCache?.user;
  if (cache?.get) {
    try {
      const saved = await cache.get(PLAYBACK_PREF_KEY);
      if (saved && typeof saved === 'object') {
        memoryPlaybackPref = {
          volume: typeof saved.volume === 'number' ? Math.max(0, Math.min(1, saved.volume)) : 0.85,
          playMode: ['sequence', 'single', 'shuffle'].includes(saved.playMode) ? saved.playMode : 'sequence',
        };
        return { ...memoryPlaybackPref };
      }
    } catch {
      // Ignore cache error
    }
  }
  return { ...memoryPlaybackPref };
}

export async function savePlaybackPref(spCtx, pref) {
  memoryPlaybackPref = {
    volume: typeof pref.volume === 'number' ? Math.max(0, Math.min(1, pref.volume)) : memoryPlaybackPref.volume,
    playMode: ['sequence', 'single', 'shuffle'].includes(pref.playMode) ? pref.playMode : memoryPlaybackPref.playMode,
  };
  const cache = spCtx?.api?.localCache?.user;
  if (cache?.set) {
    try {
      await cache.set(PLAYBACK_PREF_KEY, memoryPlaybackPref);
    } catch {
      // Ignore cache error
    }
  }
}
