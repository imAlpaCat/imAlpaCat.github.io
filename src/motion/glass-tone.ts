import { emitToneChange, isDark, onThemeChange, root } from './env';
import { pickTone, type Tone } from './glass-math';

const GRID = 24;
/** 小于这个尺寸的图（正文里的标志、图标）不影响玻璃明暗 */
const MIN_ART = 120;

interface Art {
  img: HTMLImageElement;
  /** 按显示裁切（object-fit: cover）缩成的 GRID × GRID 亮度表，0..1 */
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
 * 玻璃随底下的画面翻面：滚动时估算每块玻璃底下的平均亮度，反差大就整块换成另一种明暗。
 * 只改元素上的 data-tone（CSS 里对应 color-scheme，字、滑块、描边一起换）和 data-over（底下有画面）。
 */
export function initGlassTone(els: HTMLElement[], onTone: (el: HTMLElement, tone: Tone) => void) {
  const cache = new WeakMap<HTMLImageElement, Art | null>();
  let arts: HTMLImageElement[] = [];
  const collect = () => {
    arts = [...document.querySelectorAll<HTMLImageElement>('#page img')];
  };

  function artOf(img: HTMLImageElement, box: DOMRect): Art | null {
    if (!img.complete || !img.naturalWidth) return null;
    const ratio = box.width / box.height;
    const hit = cache.get(img);
    if (hit === null || (hit && Math.abs(hit.ratio - ratio) < 0.02)) return hit;
    const luma = readLuma(img, ratio);
    const art = luma && { img, luma, ratio };
    cache.set(img, art);
    return art;
  }

  let raf = 0;
  const update = () => {
    raf = 0;
    const theme: Tone = isDark() ? 'dark' : 'light';
    if (!root.classList.contains('lifted')) {
      let changed = false;
      for (const el of els) {
        changed ||= !!el.dataset.tone && el.dataset.tone !== theme;
        delete el.dataset.tone;
        delete el.dataset.over;
        onTone(el, theme);
      }
      if (changed) emitToneChange();
      return;
    }
    const bars = els.map((el) => ({ el, b: el.getBoundingClientRect(), sum: 0, hits: 0, n: 0 }));
    const under = arts
      .map((img) => ({ img, b: img.getBoundingClientRect() }))
      .filter(({ b }) => b.width >= MIN_ART && b.height >= MIN_ART / 2 && b.top < 80 && b.bottom > 0)
      .map(({ img, b }) => ({ b, art: artOf(img, b) }));
    const paper = theme === 'light' ? 1 : 0.06;
    for (const bar of bars) {
      const { b } = bar;
      if (!b.width) continue;
      const cols = Math.max(4, Math.round(b.width / 16));
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < cols; i++) {
          const x = b.left + ((i + 0.5) / cols) * b.width;
          const y = b.top + ((j + 0.5) / 3) * b.height;
          let v = paper;
          for (const { b: a, art } of under) {
            if (!art || x < a.left || x >= a.right || y < a.top || y >= a.bottom) continue;
            const gx = Math.floor(((x - a.left) / a.width) * GRID);
            const gy = Math.floor(((y - a.top) / a.height) * GRID);
            v = art.luma[gy * GRID + gx];
            bar.hits++;
            break;
          }
          bar.sum += v;
          bar.n++;
        }
      }
    }
    // 手机上字标隐藏，导航和控制两块几乎连着，当成一块来判断，免得一深一浅。
    const joined = bars[1]?.b.width === 0;
    const total = bars.reduce((t, b) => ({ sum: t.sum + b.sum, n: t.n + b.n }), { sum: 0, n: 0 });
    let changed = false;
    for (const { el, sum, n, hits } of bars) {
      if (!n) continue;
      const luma = joined ? total.sum / total.n : sum / n;
      const now = (el.dataset.tone as Tone | undefined) ?? theme;
      const tone = pickTone(luma, theme, now);
      if (tone !== now) changed = true;
      if (el.dataset.tone !== tone) el.dataset.tone = tone;
      el.toggleAttribute('data-over', hits > 0);
      onTone(el, tone);
    }
    if (changed) emitToneChange();
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  const refresh = () => {
    collect();
    queue();
  };

  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  // 图片的 load 不冒泡，用捕获阶段接住后加载的插画和横幅。
  document.addEventListener('load', (e) => e.target instanceof HTMLImageElement && refresh(), true);
  // 主题切换要当场换好，否则过渡动画会拍到旧的明暗
  onThemeChange(update);
  refresh();
  return refresh;
}
