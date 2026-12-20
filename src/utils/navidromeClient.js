/**
 * Navidrome / OpenSubsonic REST API 客户端
 * - 采用 Subsonic v1.16.1 标准 salt + md5(password + salt) 令牌认证
 * - 优先通过 Sun-Panel 官方 spCtx.api.network.request 代理请求（无 CORS 烦恼）
 * - 自动跟随 spCtx.networkMode（lan / wan）切换内网与公网地址
 * - 会话级稳定 salt 生成封面与音频流 URL，确保封面命中浏览器缓存零闪烁
 */

import { md5 } from './md5.js';

const CLIENT_NAME = 'sun-panel-navidrome';
const API_VERSION = '1.16.1';

// 会话级稳定盐值（用于 getCoverArt / stream URL，避免每次渲染重建 URL 导致图片闪烁）
const SESSION_SALT = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function normalizeBaseUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

/**
 * 根据 Sun-Panel 当前网络模式（lan / wan）选择生效的服务器地址
 */
export function resolveServerUrl(serverConfig, spCtx) {
  if (!serverConfig) return '';
  const wanUrl = normalizeBaseUrl(serverConfig.serverUrl);
  const lanUrl = normalizeBaseUrl(serverConfig.lanUrl);
  const mode = String(spCtx?.networkMode || 'wan').toLowerCase();
  if (mode === 'lan' && lanUrl) {
    return lanUrl;
  }
  return wanUrl || lanUrl;
}

/**
 * 浏览器直连媒体（封面 / 音频流）使用的备选地址：公网与内网地址都已配置且不同时才存在
 */
function getAlternateUrl(serverConfig, primary) {
  const wanUrl = normalizeBaseUrl(serverConfig?.serverUrl);
  const lanUrl = normalizeBaseUrl(serverConfig?.lanUrl);
  if (!wanUrl || !lanUrl || wanUrl === lanUrl) return '';
  return primary === lanUrl ? wanUrl : lanUrl;
}

let mediaFailover = false;

export function hasMediaAlternate(serverConfig, spCtx) {
  return Boolean(getAlternateUrl(serverConfig, resolveServerUrl(serverConfig, spCtx)));
}

/**
 * 切换/重置媒体直连地址的故障转移状态（音频加载失败时改用另一个地址）
 */
export function setMediaFailover(active) {
  mediaFailover = Boolean(active);
}

export function isMediaFailover() {
  return mediaFailover;
}

/**
 * 浏览器直连媒体地址：
 * - 接口请求由 Sun-Panel 服务端代理，可以走内网地址；
 * - 封面与音频由浏览器直接加载，若页面是 https 而地址是 http（混合内容会被拦截），
 *   且存在另一个 https 地址，则自动改用 https 地址；
 * - 音频加载失败后，会切换到另一个地址重试。
 */
export function resolveMediaUrl(serverConfig, spCtx) {
  const primary = resolveServerUrl(serverConfig, spCtx);
  const alt = getAlternateUrl(serverConfig, primary);
  if (!alt) return primary;
  const pageIsHttps = globalThis.location?.protocol === 'https:';
  const blocked = (u) => pageIsHttps && /^http:\/\//i.test(u);
  let chosen = mediaFailover ? alt : primary;
  const other = chosen === primary ? alt : primary;
  if (blocked(chosen) && !blocked(other)) chosen = other;
  return chosen;
}

export function isServerConfigured(serverConfig) {
  if (!serverConfig) return false;
  const hasUrl = Boolean(normalizeBaseUrl(serverConfig.serverUrl) || normalizeBaseUrl(serverConfig.lanUrl));
  return Boolean(hasUrl && String(serverConfig.username || '').trim() && String(serverConfig.password || ''));
}

function buildAuthParams(serverConfig, stable = false) {
  const salt = stable
    ? SESSION_SALT
    : Math.random().toString(36).slice(2, 10);
  const token = md5(`${serverConfig.password || ''}${salt}`);
  return {
    u: String(serverConfig.username || '').trim(),
    t: token,
    s: salt,
    v: API_VERSION,
    c: CLIENT_NAME,
    f: 'json',
  };
}

function buildRestUrl(baseUrl, endpoint, params) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  return `${baseUrl}/rest/${endpoint}?${qs.toString()}`;
}

/**
 * 解析 Sun-Panel network.request 的返回内容
 */
function parseJsonPayload(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    return JSON.parse(raw);
  }
  if (raw['subsonic-response']) {
    return raw;
  }
  if (raw.data !== undefined) {
    return typeof raw.data === 'string' ? JSON.parse(raw.data) : raw.data;
  }
  if (raw.body !== undefined) {
    return typeof raw.body === 'string' ? JSON.parse(raw.body) : raw.body;
  }
  return raw;
}

/**
 * 发送 Subsonic REST API 请求
 */
export async function subsonicRequest(spCtx, serverConfig, endpoint, extraParams = {}) {
  const baseUrl = resolveServerUrl(serverConfig, spCtx);
  if (!baseUrl) {
    throw new Error('Server URL is not configured');
  }
  const params = {
    ...buildAuthParams(serverConfig, false),
    ...extraParams,
  };
  const targetUrl = buildRestUrl(baseUrl, endpoint, params);

  if (!spCtx?.api?.network?.request) {
    throw new Error('network.request API is unavailable');
  }
  const res = await spCtx.api.network.request({
    request: {
      targetUrl,
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    },
  });
  const payload = parseJsonPayload(res);

  const sub = payload?.['subsonic-response'];
  if (!sub) {
    throw new Error('Invalid Subsonic response');
  }
  if (sub.status !== 'ok') {
    const errMsg = sub.error?.message || `Subsonic error ${sub.error?.code || ''}`;
    throw new Error(errMsg);
  }
  return sub;
}

/**
 * 构造封面图片 URL（使用会话级稳定 salt 避免重新请求导致闪烁）
 */
export function getCoverArtUrl(serverConfig, spCtx, coverArtId, size = 360) {
  if (!coverArtId || !isServerConfigured(serverConfig)) return '';
  const baseUrl = resolveMediaUrl(serverConfig, spCtx);
  if (!baseUrl) return '';
  const auth = buildAuthParams(serverConfig, true);
  delete auth.f;
  return buildRestUrl(baseUrl, 'getCoverArt', {
    ...auth,
    id: coverArtId,
    size,
  });
}

/**
 * 构造音频流 URL（直连支持浏览器原生 Range 拖拽与边下边播）
 */
export function getStreamUrl(serverConfig, spCtx, songId, quality = 'raw') {
  if (!songId || !isServerConfigured(serverConfig)) return '';
  const baseUrl = resolveMediaUrl(serverConfig, spCtx);
  if (!baseUrl) return '';
  const auth = buildAuthParams(serverConfig, true);
  delete auth.f;

  const extra = { id: songId };
  if (quality === '320') {
    extra.format = 'mp3';
    extra.maxBitRate = 320;
  } else if (quality === '192') {
    extra.format = 'opus';
    extra.maxBitRate = 192;
  } else if (quality === '128') {
    extra.format = 'opus';
    extra.maxBitRate = 128;
  } else {
    extra.format = 'raw';
  }

  return buildRestUrl(baseUrl, 'stream', {
    ...auth,
    ...extra,
  });
}

function normalizeSong(raw) {
  if (!raw || !raw.id) return null;
  return {
    id: String(raw.id),
    title: String(raw.title || 'Untitled'),
    artist: String(raw.displayArtist || raw.artist || ''),
    album: String(raw.album || ''),
    albumId: raw.albumId ? String(raw.albumId) : '',
    artistId: raw.artistId ? String(raw.artistId) : '',
    duration: Number(raw.duration) || 0,
    bitRate: Number(raw.bitRate) || 0,
    bitDepth: Number(raw.bitDepth) || 0,
    samplingRate: Number(raw.samplingRate) || 0,
    suffix: String(raw.suffix || ''),
    coverArt: raw.coverArt ? String(raw.coverArt) : String(raw.id),
    starred: Boolean(raw.starred),
    playCount: Number(raw.playCount) || 0,
    year: raw.year ? Number(raw.year) : null,
  };
}

function normalizeSongs(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeSong).filter(Boolean);
}

/**
 * 解析 LRC 格式歌词文本为带毫秒时间戳的数组
 */
export function parseLrcText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return { synced: false, lines: [] };
  }
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  const timedLines = [];
  const plainLines = [];

  rawText.split(/\r?\n/).forEach((rawLine) => {
    const matches = [...rawLine.matchAll(timeRegex)];
    const content = rawLine.replace(timeRegex, '').trim();
    if (matches.length > 0) {
      matches.forEach((m) => {
        const mins = Number(m[1]) || 0;
        const secs = Number(m[2]) || 0;
        let ms = 0;
        if (m[3]) {
          ms = m[3].length === 1
            ? Number(m[3]) * 100
            : (m[3].length === 2 ? Number(m[3]) * 10 : Number(m[3]));
        }
        const startMs = (mins * 60 + secs) * 1000 + ms;
        if (content) {
          timedLines.push({ startMs, text: content });
        }
      });
    } else if (content && !/^\[(?:ti|ar|al|by|offset|re|ve):/i.test(rawLine.trim())) {
      plainLines.push({ startMs: null, text: content });
    }
  });

  if (timedLines.length > 0) {
    timedLines.sort((a, b) => a.startMs - b.startMs);
    return { synced: true, lines: timedLines };
  }
  return { synced: false, lines: plainLines };
}

export const navidromeApi = {
  async ping(spCtx, serverConfig) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'ping');
    let hasSongLyrics = false;
    try {
      const ext = await subsonicRequest(spCtx, serverConfig, 'getOpenSubsonicExtensions');
      const list = ext.openSubsonicExtensions || [];
      hasSongLyrics = list.some((item) => item.name === 'songLyrics');
    } catch {
      hasSongLyrics = Boolean(sub.openSubsonic);
    }
    return {
      type: sub.type || 'Subsonic',
      version: sub.serverVersion || sub.version || '1.16.1',
      openSubsonic: Boolean(sub.openSubsonic),
      hasSongLyrics,
    };
  },

  async getRandomSongs(spCtx, serverConfig, size = 30) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'getRandomSongs', { size });
    return normalizeSongs(sub.randomSongs?.song);
  },

  async getStarredSongs(spCtx, serverConfig) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'getStarred2');
    return normalizeSongs(sub.starred2?.song);
  },

  async getAlbums(spCtx, serverConfig, type = 'recent', size = 24, offset = 0) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'getAlbumList2', {
      type,
      size,
      offset,
    });
    const rawList = sub.albumList2?.album || [];
    return rawList.map((a) => ({
      id: String(a.id),
      name: String(a.name || a.title || ''),
      artist: String(a.artist || ''),
      coverArt: a.coverArt ? String(a.coverArt) : String(a.id),
      songCount: Number(a.songCount) || 0,
      year: a.year ? Number(a.year) : null,
      duration: Number(a.duration) || 0,
    }));
  },

  async getAlbum(spCtx, serverConfig, id) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'getAlbum', { id });
    const album = sub.album || {};
    return {
      id: String(album.id || id),
      name: String(album.name || ''),
      artist: String(album.artist || ''),
      coverArt: album.coverArt ? String(album.coverArt) : String(album.id || id),
      year: album.year ? Number(album.year) : null,
      songs: normalizeSongs(album.song),
    };
  },

  async getPlaylists(spCtx, serverConfig) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'getPlaylists');
    const rawList = sub.playlists?.playlist || [];
    return rawList.map((p) => ({
      id: String(p.id),
      name: String(p.name || ''),
      comment: String(p.comment || ''),
      songCount: Number(p.songCount) || 0,
      duration: Number(p.duration) || 0,
      coverArt: p.coverArt ? String(p.coverArt) : '',
    }));
  },

  async getPlaylist(spCtx, serverConfig, id) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'getPlaylist', { id });
    const pl = sub.playlist || {};
    return {
      id: String(pl.id || id),
      name: String(pl.name || ''),
      comment: String(pl.comment || ''),
      coverArt: pl.coverArt ? String(pl.coverArt) : '',
      songs: normalizeSongs(pl.entry),
    };
  },

  async search(spCtx, serverConfig, query, songCount = 30, albumCount = 12) {
    const sub = await subsonicRequest(spCtx, serverConfig, 'search3', {
      query,
      songCount,
      albumCount,
      artistCount: 0,
    });
    const res = sub.searchResult3 || {};
    return {
      songs: normalizeSongs(res.song),
      albums: (res.album || []).map((a) => ({
        id: String(a.id),
        name: String(a.name || ''),
        artist: String(a.artist || ''),
        coverArt: a.coverArt ? String(a.coverArt) : String(a.id),
        songCount: Number(a.songCount) || 0,
        year: a.year ? Number(a.year) : null,
      })),
    };
  },

  async setStarred(spCtx, serverConfig, songId, starred) {
    await subsonicRequest(spCtx, serverConfig, starred ? 'star' : 'unstar', { id: songId });
  },

  async scrobble(spCtx, serverConfig, songId, submission = true) {
    try {
      await subsonicRequest(spCtx, serverConfig, 'scrobble', {
        id: songId,
        submission: submission ? 'true' : 'false',
      });
    } catch {
      // Scrobble failure is non-fatal
    }
  },

  /**
   * 优先获取 OpenSubsonic 结构化逐行歌词，失败时降级到旧版 getLyrics
   */
  async getLyrics(spCtx, serverConfig, song) {
    if (!song?.id) return { synced: false, lines: [] };

    try {
      const sub = await subsonicRequest(spCtx, serverConfig, 'getLyricsBySongId', { id: song.id });
      const list = sub.lyricsList?.structuredLyrics || [];
      if (list.length > 0) {
        // 优先选择带时间戳的同步歌词
        const preferred = list.find((item) => item.synced && Array.isArray(item.line) && item.line.length > 0)
          || list.find((item) => Array.isArray(item.line) && item.line.length > 0);
        if (preferred) {
          const lines = preferred.line
            .map((l) => ({
              startMs: typeof l.start === 'number' ? l.start : null,
              text: String(l.value || '').trim(),
            }))
            .filter((l) => l.text.length > 0);
          const isSynced = Boolean(preferred.synced && lines.some((l) => typeof l.startMs === 'number'));
          if (isSynced) {
            lines.sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0));
          }
          return { synced: isSynced, lines };
        }
      }
    } catch {
      // Fallback to legacy getLyrics
    }

    try {
      const sub = await subsonicRequest(spCtx, serverConfig, 'getLyrics', {
        artist: song.artist || '',
        title: song.title || '',
      });
      const text = sub.lyrics?.value;
      if (text) {
        return parseLrcText(text);
      }
    } catch {
      // No lyrics available
    }

    return { synced: false, lines: [] };
  },
};
