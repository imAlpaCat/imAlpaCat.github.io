import { creditHtml, type PoolItem } from '../lib/credit';
import type { LocaleBundle } from '../site.config';
import { $, bus, type PortraitReveal, shuffle } from './env';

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

  const banners = new Map<HTMLElement, PoolItem>();

  function refresh() {
    const image = box!.querySelector('img');
    if (image) image.alt = opts.ui().portraitAlt;
    for (const [el, x] of banners) el.innerHTML = creditHtml(x, opts.ui());
    if (!current) return;
    const creditEl = $('#credit');
    const html = creditHtml(current, opts.ui());
    creditEl.innerHTML = html;
    creditEl.hidden = !html;
  }

  let request = 0;
  function showPortrait(tries = 3, reveal?: PortraitReveal) {
    const id = ++request;
    const x = tall[ti++ % tall.length];
    if (!x) return;
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      if (request !== id) return;
      const old = box!.querySelector('img');
      current = x;
      box!.dataset.art = x.id;
      box!.prepend(im);
      bus.tintFrom(im);
      // 换画时两张图叠放，等新图就绪再揭开，慢网时也保留原图。
      if (old) {
        old.style.position = 'absolute';
        old.style.inset = '0';
        old.style.zIndex = '0';
        old.alt = '';
      }
      const animation = old && reveal?.(im);
      if (animation) {
        const remove = () => old.remove();
        animation.finished.then(remove, remove);
      } else {
        if (old) setTimeout(() => old.remove(), 500);
        im.classList.add('out');
        requestAnimationFrame(() => im.classList.remove('out'));
      }
      refresh();
      box!.querySelector('.ph')?.remove();
    };
    im.onerror = () => {
      if (request === id && tries > 1) showPortrait(tries - 1, reveal);
    };
    const src = x.img ? opts.base + x.img : x.full || '';
    if (!src) {
      if (request === id && tries > 1) showPortrait(tries - 1, reveal);
      return;
    }
    im.src = src;
  }

  // 首图由 HTML 直出时已经在下载，这里只补取色和占位符；它加载失败就照旧随机抽一张。
  const first = box.querySelector('img');
  const firstReady = first
    ? first.decode().then(
        () => {
          // 等待期间用户可能已经换过图
          if (!first.isConnected || request) return true;
          bus.tintFrom(first);
          box.querySelector('.ph')?.remove();
          return true;
        },
        () => !!request,
      )
    : Promise.resolve(false);

  if (opts.poolUrl) {
    fetch(opts.poolUrl)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((pool: Pool) => {
        if (pool.portrait?.length) {
          // 首图排到最后，换图时先看到别的
          current = pool.portrait.find((x) => x.id === box!.dataset.art);
          tall = shuffle(pool.portrait.filter((x) => x !== current));
          if (current) tall.push(current);
          refresh();
          firstReady.then((ok) => {
            if (!ok) showPortrait();
          });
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
            const mark = document.createElement('span');
            mark.className = 'credit';
            mark.innerHTML = creditHtml(x, opts.ui());
            if (mark.innerHTML) {
              b.append(mark);
              banners.set(mark, x);
            }
          });
        }
      })
      .catch((e) => console.warn(`随机图池 ${opts.poolUrl} 没加载到：`, e));
  }

  bus.shufflePortrait = (reveal) => showPortrait(3, reveal);
  document.querySelector('#shuffle')?.addEventListener('click', () => showPortrait());
  return refresh;
}
