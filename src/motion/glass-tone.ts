import { emitToneChange, isDark, onThemeChange, root } from './env';
import { type Ink, inkCost, pickInk } from './glass-math';

const GRID = 24;
/** 小于这个尺寸的图（正文里的标志、图标）不影响玻璃 */
const MIN_ART = 120;
/** 画面上下至少盖住玻璃高度的这个比例，才算“玻璃在画面上” */
const FULL = 0.9;

interface Art {
  luma: Float32Array;
  ratio: number;
}

/** 把图片按 cover 裁切后缩成一张很小的亮度表；跨域图读不到像素，返回 null。 */
function readLuma(img: HTMLImageElement, ratio: number): Float32Array | null {
  const c = document.createElement('canvas');
  c.width = c.height = GRID;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const { naturalWidth: w, naturalHeight: h } = img;
  const cw = Math.min(w, h * ratio);
  const ch = Math.min(h, w / ratio);
  let d: Uint8ClampedArray;
  try {
    g.drawImage(img, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, GRID, GRID);
    d = g.getImageData(0, 0, GRID, GRID).data;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'SecurityError') return null;
    throw e;
  }
  return Float32Array.from(
    { length: GRID * GRID },
    (_, i) => (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255,
  );
}

/**
 * 清透玻璃的可读性：玻璃本身保持透明，只让每个字各自按底下的画面选黑或白，
 * 并在字的附近局部压暗或提亮到刚好看得清。底下是正文时，只让正文淡下去，不模糊。
 */
export function initGlassTone(els: HTMLElement[]) {
  const cache = new WeakMap<HTMLImageElement, Art | null>();
  let arts: HTMLImageElement[] = [];
  const bars = els.map((el) => {
    const layer = (name: string) => {
      const s = document.createElement('span');
      s.className = name;
      s.setAttribute('aria-hidden', 'true');
      el.prepend(s);
      return s;
    };
    const cloak = layer('lg-cloak');
    const tint = layer('lg-tint');
    const veil = layer('lg-veil');
    return { el, tint, veil, cloak, items: [] as HTMLElement[], ink: null as Ink | null };
  });

  function artOf(img: HTMLImageElement, box: DOMRect): Art | null {
    if (!img.complete || !img.naturalWidth) return null;
    const ratio = box.width / box.height;
    const hit = cache.get(img);
    if (hit === null || (hit && Math.abs(hit.ratio - ratio) < 0.02)) return hit;
    const luma = readLuma(img, ratio);
    const art = luma && { luma, ratio };
    cache.set(img, art);
    return art;
  }

  const written = new WeakMap<HTMLElement, Record<string, string>>();
  const put = (el: HTMLElement, key: 'clipPath' | 'background', value: string) => {
    const old = written.get(el) ?? {};
    if (old[key] === value) return;
    written.set(el, { ...old, [key]: value });
    el.style[key] = value;
  };

  let raf = 0;
  const update = () => {
    raf = 0;
    let changed = false;
    // 切换语言会重建导航项，每次都现取
    for (const bar of bars) bar.items = [...bar.el.querySelectorAll<HTMLElement>(':scope > a, :scope > button')];
    const setInk = (item: HTMLElement, ink: Ink | null, cut = '') => {
      if (item.dataset.cut !== (cut || undefined)) {
        if (cut) item.dataset.cut = cut;
        else delete item.dataset.cut;
        item.style.setProperty('--cut', cut);
      }
      if ((item.dataset.ink ?? null) === ink) return;
      if (ink) item.dataset.ink = ink;
      else delete item.dataset.ink;
      changed = true;
    };
    const credits = [...document.querySelectorAll<HTMLElement>('.credit')];
    if (!root.classList.contains('lifted')) {
      for (const c of credits) c.removeAttribute('data-behind');
      for (const bar of bars) {
        bar.ink = null;
        bar.el.removeAttribute('data-over');
        for (const item of bar.items) setInk(item, null);
      }
      if (changed) emitToneChange();
      return;
    }
    const boxes = bars.map(({ el, items }) => ({
      b: el.getBoundingClientRect(),
      its: items.map((i) => i.getBoundingClientRect()),
      // 文字可以沿画面边缘分成两色；画布图标不行，只能整个换色
      txt: items.map((i) =>
        [...i.querySelectorAll(':scope > span:not(.theme-glyph)')]
          .map((s) => s.getBoundingClientRect())
          .find((r) => r.width),
      ),
    }));
    const under = arts
      .map((img) => ({ img, b: img.getBoundingClientRect() }))
      .filter(({ b }) => b.width >= MIN_ART && b.height >= MIN_ART / 2 && b.top < 80 && b.bottom > 0)
      .flatMap(({ img, b }) => {
        const art = artOf(img, b);
        return art ? [{ b, art }] : [];
      });
    // 画面的上下边缘正从玻璃底下经过时，字会一半压着画面、一半压着白纸，怎么选色都难看。
    // 这时整块按白纸处理，用一层薄纱把露出的那截画面盖淡（cloak，有过渡）。
    const over = boxes.map(({ b }) => {
      const hit = under.filter(
        ({ b: r }) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top,
      );
      const full = hit.filter(({ b: r }) => Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) >= b.height * FULL);
      return { full, part: hit.filter((h) => !full.includes(h)) };
    });

    // 图片署名滑到玻璃底下时隐去，不和导航字叠在一起
    const behind = credits.map((c) => {
      const r = c.getBoundingClientRect();
      return boxes.some(
        ({ b }) => b.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top,
      );
    });
    credits.forEach((c, i) => {
      c.toggleAttribute('data-behind', behind[i]);
    });

    // 先量每个字底下的画面，再给每块玻璃定一种字色
    const looks = bars.map((_, n) => {
      const { b, its } = boxes[n];
      return its.map((a) => {
        const seen: number[] = [];
        const rows = [0, 0, 0];
        for (let k = 0; k < 18; k++) {
          const px = a.left + (((k % 6) + 0.5) / 6) * a.width;
          const py = b.top + (0.35 + 0.15 * Math.floor(k / 6)) * b.height;
          const hit = over[n].full.find(({ b: r }) => px >= r.left && px < r.right && py >= r.top && py < r.bottom);
          if (!hit) continue;
          rows[Math.floor(k / 6)]++;
          const gx = Math.floor(((px - hit.b.left) / hit.b.width) * GRID);
          const gy = Math.floor(((py - hit.b.top) / hit.b.height) * GRID);
          seen.push(hit.art.luma[gy * GRID + gx]);
        }
        seen.sort((p, q) => p - q);
        const at = (f: number) => seen[Math.round((seen.length - 1) * f)];
        return seen.length ? { most: rows.every((n) => n >= 3), cost: inkCost(at(0.12), at(0.88)) } : null;
      });
    });
    // 手机上字标隐藏，导航和控制两块几乎连着，合在一起定字色
    const joined = !boxes[1].b.width;
    bars.forEach((bar, n) => {
      const costs = (joined ? looks : [looks[n]]).flat().flatMap((l) => (l ? [l.cost] : []));
      bar.ink = costs.length ? pickInk(costs, bar.ink) : null;
    });

    bars.forEach(({ el, tint, veil, cloak, items, ink }, n) => {
      const { b, its, txt } = boxes[n];
      const { full, part } = over[n];
      if (!b.width) return;
      const pageInk: Ink = isDark() ? 'light' : 'dark';
      items.forEach((item, i) => {
        const look = looks[n][i];
        if (!look || !ink) {
          setInk(item, null);
          tint.style.setProperty(`--s${i}`, 'transparent');
          return;
        }
        let use = ink;
        let cut = '';
        const t = txt[i];
        if (t) {
          // 画面边缘正好切过这个字：沿边缘分两色
          const art = ink === 'light' ? '#fff' : '#111214';
          for (const { b: r } of full) {
            if (r.left >= t.right || r.right <= t.left) continue;
            const split = (first: string, second: string, px: number) =>
              `linear-gradient(90deg, ${first} ${px.toFixed(1)}px, ${second} ${px.toFixed(1)}px)`;
            const page = 'var(--page-ink)';
            if (r.left > t.left) cut = split(page, art, r.left - t.left);
            else if (r.right < t.right) cut = split(art, page, r.right - t.left);
          }
        } else if (!look.most) use = pageInk;
        setInk(item, use, cut);
        tint.style.setProperty(
          `--s${i}`,
          `rgb(${use === 'light' ? '0 0 0' : '255 255 255'} / ${look.cost[use].toFixed(2)})`,
        );
      });
      const mids = its.map((a, i) => `var(--s${i}) ${(((a.left + a.width / 2 - b.left) / b.width) * 100).toFixed(1)}%`);
      put(tint, 'background', mids.length > 1 ? `linear-gradient(90deg, ${mids.join(', ')})` : 'var(--s0)');
      el.toggleAttribute(
        'data-over',
        looks[n].some((l) => l),
      );
      // 两层严格按画面的边界分开：画面上只有局部压暗，画面外只有淡化正文的薄纱
      const holes = (arts: typeof under, pad: number) =>
        arts
          .map(({ b: r }) => {
            const [x1, y1, x2, y2] = [r.left - b.left, r.top - b.top, r.right - b.left, r.bottom - b.top].map((v) =>
              (v - pad).toFixed(1),
            );
            return `M${x1} ${y1}H${x2}V${y2}H${x1}Z`;
          })
          .join('');
      put(
        veil,
        'clipPath',
        `path(evenodd, "M0 0H${b.width.toFixed(1)}V${b.height.toFixed(1)}H0Z${holes([...full, ...part], 0)}")`,
      );
      put(tint, 'clipPath', `path("${holes(full, 5) || 'M0 0'}")`);
      // 上下都盖满：玻璃边缘会把画面折射到它实际边界之外
      const columns = (part.length ? part : full)
        .map(
          ({ b: r }) =>
            `M${(r.left - b.left).toFixed(1)} 0H${(r.right - b.left).toFixed(1)}V${b.height.toFixed(1)}H${(r.left - b.left).toFixed(1)}Z`,
        )
        .join('');
      if (columns) put(cloak, 'clipPath', `path("${columns}")`);
      const on = part.length ? '1' : '0';
      if (cloak.style.getPropertyValue('--on') !== on) cloak.style.setProperty('--on', on);
    });
    if (changed) emitToneChange();
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  const refresh = () => {
    arts = [...document.querySelectorAll<HTMLImageElement>('#page img')];
    queue();
  };

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  document.addEventListener('load', (e) => e.target instanceof HTMLImageElement && refresh(), true);
  onThemeChange(update);
  refresh();
  return refresh;
}
