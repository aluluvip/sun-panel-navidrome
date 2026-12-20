/**
 * 精致内联 SVG 矢量图标集（统一 24x24 网格，圆润现代风格）
 */

import { svg } from 'lit';

export const iconPlay = () => svg`
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7.5 5.14a1.4 1.4 0 0 1 2.13-1.2l10.22 6.86a1.4 1.4 0 0 1 0 2.32L9.63 20.06a1.4 1.4 0 0 1-2.13-1.2V5.14Z"/>
  </svg>
`;

export const iconPause = () => svg`
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="4.5" width="4.4" height="15" rx="1.6"/>
    <rect x="13.6" y="4.5" width="4.4" height="15" rx="1.6"/>
  </svg>
`;

export const iconPrev = () => svg`
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="4.5" y="5.5" width="2.4" height="13" rx="1.2"/>
    <path d="M18.6 5.9a1.2 1.2 0 0 0-1.85-1l-8.4 5.9a1.2 1.2 0 0 0 0 1.98l8.4 5.9a1.2 1.2 0 0 0 1.85-1V5.9Z"/>
  </svg>
`;

export const iconNext = () => svg`
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="17.1" y="5.5" width="2.4" height="13" rx="1.2"/>
    <path d="M5.4 5.9a1.2 1.2 0 0 1 1.85-1l8.4 5.9a1.2 1.2 0 0 1 0 1.98l-8.4 5.9a1.2 1.2 0 0 1-1.85-1V5.9Z"/>
  </svg>
`;

export const iconHeart = (filled = false) => (filled
  ? svg`
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 20.6c-.35 0-.7-.12-.98-.35-1.56-1.28-3.04-2.46-4.27-3.65C4.18 14.12 2.5 11.77 2.5 8.85 2.5 5.75 4.86 3.5 7.75 3.5c1.73 0 3.31.83 4.25 2.13A5.28 5.28 0 0 1 16.25 3.5c2.89 0 5.25 2.25 5.25 5.35 0 2.92-1.68 5.27-4.25 7.75-1.23 1.19-2.71 2.37-4.27 3.65-.28.23-.63.35-.98.35Z"/>
    </svg>
  `
  : svg`
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 19.6c-1.5-1.22-2.94-2.37-4.13-3.52C5.38 13.68 3.75 11.49 3.75 8.85c0-2.4 1.84-4.1 4-4.1 1.67 0 3.16.92 4.25 2.4 1.09-1.48 2.58-2.4 4.25-2.4 2.16 0 4 1.7 4 4.1 0 2.64-1.63 4.83-4.12 7.23-1.19 1.15-2.63 2.3-4.13 3.52Z"/>
    </svg>
  `);

export const iconShuffle = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M16 3h5v5"/>
    <path d="M4 20 21 3"/>
    <path d="M21 16v5h-5"/>
    <path d="M15 15l6 6"/>
    <path d="M4 4l5 5"/>
  </svg>
`;

export const iconRepeat = (single = false) => (single
  ? svg`
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m17 2 4 4-4 4"/>
      <path d="M3 11v-1a4 4 0 0 1 4-4h14"/>
      <path d="m7 22-4-4 4-4"/>
      <path d="M21 13v1a4 4 0 0 1-4 4H3"/>
      <path d="M11 10h1v4"/>
    </svg>
  `
  : svg`
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="m17 2 4 4-4 4"/>
      <path d="M3 11v-1a4 4 0 0 1 4-4h14"/>
      <path d="m7 22-4-4 4-4"/>
      <path d="M21 13v1a4 4 0 0 1-4 4H3"/>
    </svg>
  `);

export const iconLyrics = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 6h12"/>
    <path d="M4 11h16"/>
    <path d="M4 16h9"/>
    <circle cx="18.5" cy="17.5" r="2"/>
    <path d="M20.5 17.5V12l-2.5.6"/>
  </svg>
`;

export const iconQueue = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 6h16"/>
    <path d="M4 12h16"/>
    <path d="M4 18h10"/>
    <path d="m17 15.5 4 2.5-4 2.5v-5Z" fill="currentColor" stroke="none"/>
  </svg>
`;

export const iconLibrary = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="7" height="7" rx="2"/>
    <rect x="13.5" y="3.5" width="7" height="7" rx="2"/>
    <rect x="3.5" y="13.5" width="7" height="7" rx="2"/>
    <rect x="13.5" y="13.5" width="7" height="7" rx="2"/>
  </svg>
`;

export const iconVolume = (muted = false) => (muted
  ? svg`
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z"/>
      <path d="m22 9-6 6"/>
      <path d="m16 9 6 6"/>
    </svg>
  `
  : svg`
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z"/>
      <path d="M15.5 8.5a5 5 0 0 1 0 7"/>
      <path d="M18.6 5.8a9 9 0 0 1 0 12.4"/>
    </svg>
  `);

export const iconMusicNote = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9 18V5l12-2v13"/>
    <circle cx="6" cy="18" r="3"/>
    <circle cx="18" cy="16" r="3"/>
  </svg>
`;

export const iconSearch = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7"/>
    <path d="m20 20-3.8-3.8"/>
  </svg>
`;

export const iconSettings = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3.2"/>
    <path d="M19.4 15a1.6 1.6 0 0 0 .32 1.76l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.76-.32 1.6 1.6 0 0 0-.97 1.46V21a2 2 0 1 1-4 0v-.09a1.6 1.6 0 0 0-.98-1.46 1.6 1.6 0 0 0-1.76.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.76 1.6 1.6 0 0 0-1.46-.97H3a2 2 0 1 1 0-4h.09a1.6 1.6 0 0 0 1.46-.98 1.6 1.6 0 0 0-.32-1.76l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.76.32h.08A1.6 1.6 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.6 1.6 0 0 0 .98 1.46 1.6 1.6 0 0 0 1.76-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.76v.08a1.6 1.6 0 0 0 1.46.97H21a2 2 0 1 1 0 4h-.09a1.6 1.6 0 0 0-1.51 1.05Z"/>
  </svg>
`;

export const iconDisc = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/>
    <circle cx="12" cy="12" r="2.5"/>
    <path d="M12 6a6 6 0 0 1 6 6"/>
  </svg>
`;

export const iconRefresh = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21 12a9 9 0 1 1-2.64-6.36"/>
    <path d="M21 3v6h-6"/>
  </svg>
`;

export const iconSparkles = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/>
    <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>
  </svg>
`;

export const iconClock = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/>
    <path d="M12 7v5l3.5 2"/>
  </svg>
`;

export const iconPlaylist = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 6h13"/>
    <path d="M3 12h10"/>
    <path d="M3 18h7"/>
    <path d="M17 17V9l4-1"/>
    <circle cx="15" cy="17" r="2"/>
  </svg>
`;

export const iconBack = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="m15 18-6-6 6-6"/>
  </svg>
`;

export const iconPlus = () => svg`
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 5v14"/>
    <path d="M5 12h14"/>
  </svg>
`;
