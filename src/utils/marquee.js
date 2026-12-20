/**
 * 智能溢出跑马灯工具（仅当歌名/歌手/专辑文本超出容器宽度时平滑无缝滚动）
 */

import { html, css } from 'lit';

const MARQUEE_GAP = 28;

export function renderMarquee(text, extraClass = '') {
  const str = text == null ? '' : String(text);
  return html`
    <div class="marquee-viewport ${extraClass}" title=${str}>
      <div class="marquee-track">
        <span class="marquee-text">${str}</span>
        <span class="marquee-clone" aria-hidden="true">${str}</span>
      </div>
    </div>
  `;
}

export function syncMarquees(rootEl) {
  if (!rootEl) return;
  const viewports = rootEl.querySelectorAll('.marquee-viewport');
  viewports.forEach((vp) => {
    const textEl = vp.querySelector('.marquee-text');
    const trackEl = vp.querySelector('.marquee-track');
    if (!textEl || !trackEl) return;

    const textW = textEl.getBoundingClientRect().width;
    const vpW = vp.getBoundingClientRect().width;
    if (vpW <= 0 || textW <= 0) return;

    const textStr = textEl.textContent || '';
    const textChanged = vp.dataset.text !== textStr;
    const isOverflow = textW > vpW + 1;
    const wasOverflow = vp.classList.contains('is-overflow');

    if (isOverflow) {
      const shift = (textW + MARQUEE_GAP).toFixed(2);
      const dur = Math.max(7, Math.min(24, (textW + MARQUEE_GAP) / 22 + 2.4)).toFixed(2);
      if (!wasOverflow || vp.dataset.shift !== shift || textChanged) {
        vp.style.setProperty('--marquee-shift', `${shift}px`);
        vp.style.setProperty('--marquee-dur', `${dur}s`);
        vp.dataset.shift = shift;
        vp.dataset.text = textStr;
        vp.classList.add('is-overflow');
        if (textChanged && wasOverflow) {
          trackEl.style.animation = 'none';
          // Trigger reflow so new song title starts from beginning
          void trackEl.offsetWidth;
          trackEl.style.animation = '';
        }
      }
    } else if (wasOverflow || textChanged) {
      vp.classList.remove('is-overflow');
      delete vp.dataset.shift;
      vp.dataset.text = textStr;
      vp.style.removeProperty('--marquee-shift');
      vp.style.removeProperty('--marquee-dur');
    }
  });
}

export const marqueeStyles = css`
  .marquee-viewport {
    display: flex;
    align-items: center;
    width: 100%;
    max-width: 100%;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  .marquee-viewport.hug {
    width: auto;
    flex: 0 1 auto;
  }

  .marquee-viewport.centered:not(.is-overflow) {
    justify-content: center;
  }

  .marquee-viewport.is-overflow {
    justify-content: flex-start;
    mask-image: linear-gradient(90deg, #000 0%, #000 calc(100% - 12px), transparent 100%);
    -webkit-mask-image: linear-gradient(90deg, #000 0%, #000 calc(100% - 12px), transparent 100%);
  }

  .marquee-track {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    min-width: max-content;
  }

  .marquee-text,
  .marquee-clone {
    display: inline-block;
    flex-shrink: 0;
    white-space: nowrap;
  }

  .marquee-clone {
    display: none;
    padding-left: 28px;
  }

  .marquee-viewport.is-overflow .marquee-clone {
    display: inline-block;
  }

  .marquee-viewport.is-overflow:not(.hover-only) .marquee-track,
  .queue-row.current .marquee-viewport.is-overflow.hover-only .marquee-track,
  .queue-row:hover .marquee-viewport.is-overflow.hover-only .marquee-track {
    will-change: transform;
    animation: marqueeGlide var(--marquee-dur, 9s) linear infinite;
  }

  @keyframes marqueeGlide {
    0%, 18% {
      transform: translate3d(0, 0, 0);
    }
    88%, 100% {
      transform: translate3d(calc(-1 * var(--marquee-shift, 120px)), 0, 0);
    }
  }
`;
