/**
 * 流体毛玻璃主题配色与格式化工具
 */

export const GLASS_THEMES = {
  aurora: {
    id: 'aurora',
    labelKey: 'ACCENT_AURORA',
    accent: '#38e8d8',
    accentRgb: '56, 232, 216',
    gradient: 'linear-gradient(135deg, #42f5e6 0%, #3b82f6 100%)',
    idleDark: 'radial-gradient(circle at 18% 22%, rgba(56, 232, 216, 0.34), transparent 52%), radial-gradient(circle at 84% 78%, rgba(59, 130, 246, 0.36), transparent 55%), linear-gradient(145deg, rgba(12, 20, 34, 0.92), rgba(16, 25, 44, 0.94))',
    idleLight: 'radial-gradient(circle at 18% 22%, rgba(56, 210, 200, 0.32), transparent 55%), radial-gradient(circle at 84% 78%, rgba(96, 165, 250, 0.32), transparent 58%), linear-gradient(145deg, rgba(235, 246, 255, 0.92), rgba(226, 242, 248, 0.94))',
  },
  violet: {
    id: 'violet',
    labelKey: 'ACCENT_VIOLET',
    accent: '#a78bfa',
    accentRgb: '167, 139, 250',
    gradient: 'linear-gradient(135deg, #c084fc 0%, #6366f1 100%)',
    idleDark: 'radial-gradient(circle at 20% 24%, rgba(167, 139, 250, 0.36), transparent 52%), radial-gradient(circle at 82% 76%, rgba(236, 72, 153, 0.28), transparent 55%), linear-gradient(145deg, rgba(18, 16, 36, 0.92), rgba(22, 18, 42, 0.94))',
    idleLight: 'radial-gradient(circle at 20% 24%, rgba(167, 139, 250, 0.32), transparent 55%), radial-gradient(circle at 82% 76%, rgba(244, 114, 182, 0.24), transparent 58%), linear-gradient(145deg, rgba(245, 240, 255, 0.92), rgba(238, 242, 255, 0.94))',
  },
  rose: {
    id: 'rose',
    labelKey: 'ACCENT_ROSE',
    accent: '#fb7185',
    accentRgb: '251, 113, 133',
    gradient: 'linear-gradient(135deg, #fb7185 0%, #f97316 100%)',
    idleDark: 'radial-gradient(circle at 20% 22%, rgba(251, 113, 133, 0.36), transparent 52%), radial-gradient(circle at 82% 78%, rgba(249, 115, 22, 0.28), transparent 56%), linear-gradient(145deg, rgba(28, 15, 24, 0.92), rgba(32, 18, 28, 0.94))',
    idleLight: 'radial-gradient(circle at 20% 22%, rgba(251, 113, 133, 0.28), transparent 55%), radial-gradient(circle at 82% 78%, rgba(251, 146, 60, 0.24), transparent 58%), linear-gradient(145deg, rgba(255, 241, 244, 0.92), rgba(255, 246, 238, 0.94))',
  },
  amber: {
    id: 'amber',
    labelKey: 'ACCENT_AMBER',
    accent: '#fbbf24',
    accentRgb: '251, 191, 36',
    gradient: 'linear-gradient(135deg, #fcd34d 0%, #f59e0b 100%)',
    idleDark: 'radial-gradient(circle at 20% 22%, rgba(251, 191, 36, 0.32), transparent 52%), radial-gradient(circle at 82% 78%, rgba(249, 115, 22, 0.26), transparent 56%), linear-gradient(145deg, rgba(28, 22, 14, 0.92), rgba(24, 18, 14, 0.94))',
    idleLight: 'radial-gradient(circle at 20% 22%, rgba(251, 191, 36, 0.28), transparent 55%), radial-gradient(circle at 82% 78%, rgba(251, 146, 60, 0.24), transparent 58%), linear-gradient(145deg, rgba(255, 250, 235, 0.92), rgba(255, 245, 230, 0.94))',
  },
  glacier: {
    id: 'glacier',
    labelKey: 'ACCENT_GLACIER',
    accent: '#60a5fa',
    accentRgb: '96, 165, 250',
    gradient: 'linear-gradient(135deg, #7dd3fc 0%, #3b82f6 100%)',
    idleDark: 'radial-gradient(circle at 20% 22%, rgba(125, 211, 252, 0.34), transparent 52%), radial-gradient(circle at 82% 78%, rgba(99, 102, 241, 0.32), transparent 56%), linear-gradient(145deg, rgba(13, 21, 38, 0.92), rgba(16, 26, 46, 0.94))',
    idleLight: 'radial-gradient(circle at 20% 22%, rgba(125, 211, 252, 0.34), transparent 55%), radial-gradient(circle at 82% 78%, rgba(129, 140, 248, 0.26), transparent 58%), linear-gradient(145deg, rgba(238, 246, 255, 0.92), rgba(234, 241, 255, 0.94))',
  },
};

export function getGlassTheme(id) {
  return GLASS_THEMES[id] || GLASS_THEMES.aurora;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function formatQualityBadge(track) {
  if (!track) return '';
  const suffix = String(track.suffix || '').toUpperCase();
  const isLossless = ['FLAC', 'ALAC', 'WAV', 'AIFF', 'APE', 'DSF', 'WV'].includes(suffix);
  if (isLossless) {
    if (track.bitDepth && track.samplingRate) {
      const khz = Math.round(track.samplingRate / 100) / 10;
      if (track.bitDepth >= 24 || khz > 48) {
        return `Hi-Res · ${suffix}`;
      }
    }
    return suffix;
  }
  if (suffix && track.bitRate) {
    return `${suffix} ${track.bitRate}k`;
  }
  return suffix || (track.bitRate ? `${track.bitRate}k` : '');
}
