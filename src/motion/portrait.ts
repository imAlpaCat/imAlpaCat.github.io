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
  arrival?: { portrait?: string; banners: string[] };
  mode: 'pool' | 'static';
  poolUrl: string;
  base: string;
  alt: string;
  creditPrefix: string;
  creditJoiner: string;
  creditPrimaryLabel: string;
  creditSourceLabel: string;
}

// 只按 ID 在当前图池中找回原图，插画失效时仍走随机选择和重试。
function draw(items: PoolItem[], preferred: string[] = []) {
  const deck = shuffle(items.slice());
  preferred.forEach((id, index) => {
    const match = deck.findIndex((item) => item.id === id);
    if (match >= 0 && index < deck.length) [deck[index], deck[match]] = [deck[match], deck[index]];
  });
  return deck;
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
    return;
  }

  let tall: PoolItem[] = [];
  let ti = 0;

  const credit = (x: PoolItem) => {
    const parts: string[] = [];
    const pageUrl = x.page ? safeUrl(x.page) : '';
    const srcUrl = x.source ? safeUrl(x.source) : '';
    if (pageUrl) {
      parts.push(
        `<a href="${esc(pageUrl)}" target="_blank" rel="noopener noreferrer">${esc(opts.creditPrimaryLabel)}</a>`,
      );
    }
    if (srcUrl) {
      parts.push(
        `<a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer">${esc(opts.creditSourceLabel)}</a>`,
      );
    }
    return parts.length ? `${esc(opts.creditPrefix)}${parts.join(esc(opts.creditJoiner))}` : '';
  };

  function showPortrait(tries = 3) {
    const x = tall[ti++ % tall.length];
    if (!x) return;
    const old = box!.querySelector('img');
    const im = new Image();
    im.decoding = 'async';
    im.alt = opts.alt;
    if (old || !opts.arrival) im.className = 'out';
    im.onload = () => {
      box!.dataset.art = x.id;
      box!.prepend(im);
      bus.tintFrom(im);
      requestAnimationFrame(() => im.classList.remove('out'));
      if (old) {
        old.classList.add('out');
        setTimeout(() => old.remove(), 500);
      }
      const creditEl = $('#credit');
      const html = credit(x);
      creditEl.innerHTML = html;
      creditEl.hidden = !html;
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
          tall = draw(pool.portrait, opts.arrival?.portrait ? [opts.arrival.portrait] : []);
          showPortrait();
          const shuffleBtn = document.querySelector<HTMLButtonElement>('#shuffle');
          if (shuffleBtn) shuffleBtn.hidden = false;
        }
        if (pool.landscape?.length) {
          const wide = draw(pool.landscape, opts.arrival?.banners);
          let i = 0;
          document.querySelectorAll<HTMLElement>('#proj .banner[data-random]').forEach((b) => {
            const x = wide[i++];
            if (!x) return;
            b.dataset.art = x.id;
            const s = x.img ? opts.base + x.img : x.thumb || '';
            if (!s) return;
            const im = document.createElement('img');
            im.className = opts.arrival ? 'banner-img' : 'banner-img out';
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
}
