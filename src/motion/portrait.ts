import { $, bus, esc, shuffle } from './env';

/** 随机配图：竖图当首屏插画（可点“换一张”），横图当没指定图片的项目横幅。 */
/** public/art/pool.json 里的一张图（由 tools/wallhaven-pool.mjs 生成） */
interface PoolItem {
  id: string;
  full: string;
  thumb: string;
  page: string;
  source?: string;
  /** 本地缩小过的 WebP，相对网站根目录 */
  img?: string;
}
interface Pool {
  portrait: PoolItem[];
  landscape: PoolItem[];
}

export function initPortrait(POOL: string, base: string) {
  /* ---------- 配图：竖图当个人插画（可点"换一张"），横图当项目横幅 ---------- */
  let tall: PoolItem[] = [],
    ti = 0;
  const credit = (x: PoolItem) =>
    `图：<a href="${esc(x.page)}" target="_blank" rel="noopener">Wallhaven</a>${x.source ? `，<a href="${esc(x.source)}" target="_blank" rel="noopener">原出处</a>` : ''}`;
  function showPortrait(tries = 3) {
    const x = tall[ti++ % tall.length];
    if (!x) return;
    const box = $('#portrait'),
      old = box.querySelector('img'),
      im = new Image();
    im.decoding = 'async';
    im.alt = '随机插画';
    im.className = 'out';
    im.onload = () => {
      box.prepend(im);
      bus.tintFrom(im);
      requestAnimationFrame(() => im.classList.remove('out'));
      if (old) {
        old.classList.add('out');
        setTimeout(() => old.remove(), 500);
      }
      $('#credit').innerHTML = credit(x);
      $('#credit').hidden = false;
      box.querySelector('.ph')?.remove();
    };
    im.onerror = () => {
      if (tries > 1) showPortrait(tries - 1);
    }; // 这张坏了就换下一张
    im.src = x.img ? base + x.img : x.full;
  }
  if (POOL)
    fetch(POOL)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((pool: Pool) => {
        tall = shuffle(pool.portrait.slice());
        showPortrait();
        $('#shuffle').hidden = false;
        const wide = shuffle(pool.landscape.slice());
        let i = 0;
        document.querySelectorAll<HTMLElement>('#proj .banner[data-random]').forEach((b) => {
          const x = wide[i++];
          if (!x) return;
          const s = x.img ? base + x.img : x.thumb;
          const im = new Image();
          im.onload = () => {
            b.style.backgroundImage = `url("${encodeURI(s)}")`;
            b.querySelector('.g')?.remove();
          };
          im.src = s;
        });
      })
      .catch((e) => console.warn(`随机图池 ${POOL} 没加载到：`, e));
  $('#shuffle').addEventListener('click', () => showPortrait());
}
