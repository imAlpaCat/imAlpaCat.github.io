import type { LocaleBundle } from '../site.config';
import { $, bus, esc, safeUrl, shuffle } from './env';

/** public/art/pool.json 里的一张图（精简版只含页面用到的字段） */
interface PoolItem {
  id: string;
  page?: string;
  source?: string;
  /** 本地缩小过的 WebP，相对网站根目录 */
  img?: string;
  /** 兼容旧版图池字段 */
  full?: string;
  thumb?: string;
}
interface Pool {
  portrait: PoolItem[];
  landscape: PoolItem[];
}

export interface PortraitOptions {
  mode: 'pool' | 'static';
  poolUrl: string;
  base: string;
  ui: () => LocaleBundle['ui'];
}

/** 首屏插画与项目横幅：支持固定静态图（零额外请求）与图池随机抽图两种模式。 */
export function initPortrait(opts: PortraitOptions) {
  const box = document.querySelector<HTMLElement>('#portrait');
  if (!box) return;

  // 静态模式：图片已由 HTML 直出，加载后通知海浪提取主色即可
  if (opts.mode === 'static') {
    const im = box.querySelector<HTMLImageElement>('img');
    if (!im) return;
    if (im.complete && im.naturalWidth > 0) bus.tintFrom(im);
    else im.addEventListener('load', () => bus.tintFrom(im), { once: true });
    return () => {
      im.alt = opts.ui().portraitAlt;
    };
  }

  let current: PoolItem | undefined;
  let tall: PoolItem[] = [];
  let ti = 0;

  const credit = (x: PoolItem) => {
    const ui = opts.ui();
    const parts: string[] = [];
    const pageUrl = x.page ? safeUrl(x.page) : '';
    const srcUrl = x.source ? safeUrl(x.source) : '';
    if (pageUrl) {
      parts.push(
        `<a href="${esc(pageUrl)}" target="_blank" rel="noopener noreferrer">${esc(ui.creditPrimaryLabel)}</a>`,
      );
    }
    if (srcUrl) {
      parts.push(`<a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer">${esc(ui.creditSourceLabel)}</a>`);
    }
    return parts.length ? `${esc(ui.creditPrefix)}${parts.join(esc(ui.creditJoiner))}` : '';
  };

  function refresh() {
    for (const im of box!.querySelectorAll('img')) im.alt = opts.ui().portraitAlt;
    if (!current) return;
    const creditEl = $('#credit');
    const html = credit(current);
    creditEl.innerHTML = html;
    creditEl.hidden = !html;
  }

  function showPortrait(tries = 3) {
    const x = tall[ti++ % tall.length];
    if (!x) return;
    const old = box!.querySelector('img');
    const im = new Image();
    im.decoding = 'async';
    im.className = 'out';
    im.onload = () => {
      current = x;
      box!.dataset.art = x.id;
      box!.prepend(im);
      bus.tintFrom(im);
      requestAnimationFrame(() => im.classList.remove('out'));
      if (old) {
        old.classList.add('out');
        setTimeout(() => old.remove(), 500);
      }
      refresh();
      box!.querySelector('.ph')?.remove();
    };
    im.onerror = () => {
      if (tries > 1) showPortrait(tries - 1);
    };
    const src = x.img ? opts.base + x.img : x.full || '';
    if (!src) {
      if (tries > 1) showPortrait(tries - 1);
      return;
    }
    im.src = src;
  }

  if (opts.poolUrl) {
    fetch(opts.poolUrl)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((pool: Pool) => {
        if (pool.portrait?.length) {
          tall = shuffle(pool.portrait);
          showPortrait();
          const shuffleBtn = document.querySelector<HTMLButtonElement>('#shuffle');
          if (shuffleBtn) shuffleBtn.hidden = false;
        }
        if (pool.landscape?.length) {
          const wide = shuffle(pool.landscape);
          let i = 0;
          document.querySelectorAll<HTMLElement>('#proj .banner[data-random]').forEach((b) => {
            const x = wide[i++];
            if (!x) return;
            b.dataset.art = x.id;
            const s = x.img ? opts.base + x.img : x.thumb || '';
            if (!s) return;
            const im = document.createElement('img');
            im.className = 'banner-img out';
            im.alt = '';
            im.loading = 'lazy';
            im.decoding = 'async';
            im.onload = () => {
              im.classList.remove('out');
              b.querySelector('.g')?.remove();
            };
            im.src = s;
            b.prepend(im);
          });
        }
      })
      .catch((e) => console.warn(`随机图池 ${opts.poolUrl} 没加载到：`, e));
  }

  document.querySelector('#shuffle')?.addEventListener('click', () => showPortrait());
  return refresh;
}
