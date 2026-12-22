import { $, bus, cssVar, isDark, mqReduce, onReduceMotionChange, onThemeChange, root } from './env';
import { canvasScale, dominantHue, hsl, wave } from './field';
import { follow, loop } from './loop';

export function initWaves() {
  /* ---------- 背景：点阵海浪 ----------
   每个点的大小和浓淡由几道不同方向、不同速度的正弦波叠加决定，看起来像缓慢起伏的水面；
   正文那一栏底下压淡（mask），两侧留白处最浓；指针附近的点被推开，点击会荡开一圈涟漪。
   越往页面下方海越平静，读到页尾接上小恐龙的地平线；点的颜色会带一点当前插画的主色。
   静置时以 30 fps 绘制，交互期间跟随屏幕刷新；减少动态效果时只画静止一帧。 */
  const cv = $<HTMLCanvasElement>('#waves');
  const ctx = cv.getContext('2d')!;
  let W = 0;
  let H = 0;
  let GAP = 16;
  let pts = new Float32Array(0);
  let baseRGB = [79, 111, 146];
  let curRGB: number[] | null = null;
  let tint: number | null = null;
  const t0 = performance.now();
  const ptr = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, on: 0, onT: 0 };
  const ripples: { x: number; y: number; age: number }[] = [];
  let activeUntil = 0;
  const interactive = (now: number) => !!(bus.waveEffect || bus.waveLayer || ripples.length || now < activeUntil);
  let lowFps = false;
  let slowFrames = 0;
  let fastFrames = 0;

  const readCol = () => {
    const m = cssVar('wave').match(/[\d.]+/g);
    if (m && m.length >= 3) baseRGB = m.slice(0, 3).map(Number);
  };

  function tintFrom(img: HTMLImageElement) {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    let d: Uint8ClampedArray;
    try {
      g.drawImage(img, 0, 0, 24, 32);
      d = g.getImageData(0, 0, 24, 32).data;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'SecurityError') {
        tint = null;
        return;
      }
      throw e;
    }
    tint = dominantHue(d);
    wake();
  }

  const targetRGB = () => {
    if (tint === null) return baseRGB;
    const t = hsl(tint, 0.38, isDark() ? 0.66 : 0.46);
    return baseRGB.map((v, i) => v * 0.6 + t[i] * 0.4);
  };

  function layout() {
    W = innerWidth;
    H = innerHeight;
    const dpr = canvasScale(W, H, devicePixelRatio || 1, lowFps ? 1.5 : 2);
    GAP = W < 600 ? 18 : 16;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = Math.ceil(W / GAP) + 1;
    const rows = Math.ceil(H / GAP) + 1;
    pts = new Float32Array(cols * rows * 3);
    const half = Math.min(W, 880) / 2;
    const soft = W < 900 ? 0 : 1;
    for (let r = 0, i = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * GAP + ((r % 2) * GAP) / 2;
        const y = r * GAP;
        const e = Math.min(1, Math.max(0, (Math.abs(x - W / 2) - half + 80) / 220));
        pts[i++] = x;
        pts[i++] = y;
        pts[i++] = soft ? 0.3 + 0.7 * e * e * (3 - 2 * e) : 0.24; // 窄屏没有留白，点全在正文底下，要比宽屏的正文区更淡
      }
    }
  }

  const B = 20;
  const buckets = Array.from({ length: B }, (): number[] => []);

  // 只在不限帧的交互阶段评估负载。恢复阈值留出余量，避免反复切换清晰度。
  function adapt(now: number, dt: number) {
    if (devicePixelRatio <= 1.5 || !interactive(now)) {
      slowFrames = fastFrames = 0;
      return;
    }
    slowFrames = dt > 0.037 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
    fastFrames = dt < 0.021 ? fastFrames + 1 : 0;
    if (lowFps ? fastFrames < 60 : slowFrames < 10) return;
    lowFps = !lowFps;
    root.toggleAttribute('data-low-fps', lowFps);
    slowFrames = fastFrames = 0;
    layout();
  }

  function frame(now: number, dt: number) {
    const still = mqReduce.matches;
    if (!still) adapt(now, dt);
    const e = (k: number) => follow(k, dt, 30);
    const t = (now - t0) / 1000 + bus.wavePhase;
    const base = isDark() ? 0.62 : 0.42;
    ptr.sx += (ptr.x - ptr.sx) * e(0.2);
    ptr.sy += (ptr.y - ptr.sy) * e(0.2);
    ptr.on += (ptr.onT - ptr.on) * e(0.08);
    for (const r of ripples) r.age += dt;
    while (ripples.length && ripples[0].age > 2) ripples.shift();
    for (const b of buckets) b.length = 0;

    const effect = !still && bus.waveEffect;
    const docH = document.documentElement.scrollHeight || 1;
    const sy0 = scrollY;
    const calmAt = (y: number) => {
      let u = ((y + sy0) / docH - 0.3) / 0.65;
      u = Math.min(1, Math.max(0, u));
      return u * u * (3 - 2 * u);
    };

    const tg = targetRGB();
    if (!curRGB) curRGB = tg.slice();
    for (let i = 0; i < 3; i++) curRGB[i] += (tg[i] - curRGB[i]) * (still ? 1 : e(0.05));
    const col = `rgb(${curRGB.map(Math.round).join(',')})`;

    for (let i = 0; i < pts.length; i += 3) {
      let x = pts[i];
      let y = pts[i + 1];
      const m = pts[i + 2];
      const calm = calmAt(y);
      const change = effect ? effect(now, i / 3, x, y, W, H) : undefined;
      const h = wave(x, y, t + (change?.phase ?? 0)) * (1 - 0.82 * calm);
      let v = (h + 1) / 2;
      v = v * v * (3 - 2 * v);
      let size = 0.45 + 1.55 * v * v;
      let a = (0.12 + 0.88 * v) * m * base;
      y += Math.cos(h * 2.2) * 2.2 * (1 - calm);
      if (!still && ptr.on > 0.01) {
        const dx = x - ptr.sx;
        const dy = y - ptr.sy;
        const d2 = dx * dx + dy * dy;
        if (d2 < 19600) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / 140) ** 2 * ptr.on;
          x += (dx / d) * f * 14;
          y += (dy / d) * f * 14;
          size += f * 0.6;
        }
      }
      for (const r of ripples) {
        const dx = x - r.x;
        const dy = y - r.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const band = d - r.age * (420 - 65 * r.age);
        if (band > -84 && band < 42) {
          const k = Math.cos(band * 0.055) * Math.exp(-((band / 35) ** 2)) * (1 - r.age / 2) ** 2;
          x += (dx / d) * k * 8;
          y += (dy / d) * k * 8;
          size += k * 0.8;
          a += k * 0.2 * base;
        }
      }
      if (y < 120) {
        const u = Math.max(0, (y - 24) / 96);
        a *= u * u * (3 - 2 * u);
      }
      if (change) {
        x = change.x + (x - pts[i]) * (1 - change.intensity);
        y = change.y + (y - pts[i + 1]) * (1 - change.intensity);
        size += (2.1 - size) * change.intensity;
        a += (0.62 - a) * change.intensity;
        a *= change.opacity ?? 1;
      }
      if (a < 0.02) continue;
      buckets[Math.min(B - 1, Math.round(a * (B - 1)))].push(x, y, size);
    }

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = col;
    for (let b = 1; b < B; b++) {
      const l = buckets[b];
      if (!l.length) continue;
      ctx.globalAlpha = b / (B - 1);
      ctx.beginPath();
      for (let j = 0; j < l.length; j += 3) {
        ctx.moveTo(l[j] + l[j + 2], l[j + 1]);
        ctx.arc(l[j], l[j + 1], l[j + 2], 0, 6.2832);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!still && bus.waveLayer) {
      ctx.save();
      bus.waveLayer(ctx, now, W, H);
      ctx.restore();
    }
    return !still;
  }

  const wake = loop(frame, { maxDt: 0.1, fps: 30, fullRate: interactive });

  addEventListener(
    'pointermove',
    (e) => {
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      if (ptr.sx < -9e3) {
        ptr.sx = ptr.x;
        ptr.sy = ptr.y;
      }
      ptr.onT = e.pointerType === 'mouse' ? 1 : 0;
      if (ptr.onT) activeUntil = performance.now() + 600;
    },
    { passive: true },
  );
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.target instanceof Element && e.target.closest('a,button')) return;
      ripples.push({ x: e.clientX, y: e.clientY, age: 0 });
      if (ripples.length > 6) ripples.shift();
      wake();
    },
    { passive: true },
  );
  root.addEventListener('mouseleave', () => {
    ptr.onT = 0;
    activeUntil = performance.now() + 600;
  });

  const onTheme = () => {
    readCol();
    wake();
  };
  let rt: ReturnType<typeof setTimeout> | undefined;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      lowFps = false;
      root.removeAttribute('data-low-fps');
      slowFrames = fastFrames = 0;
      layout();
      wake();
    }, 120);
  });
  addEventListener('scroll', wake, { passive: true });
  onReduceMotionChange(wake);
  onThemeChange(onTheme);
  readCol();
  layout();
  wake();

  bus.wakeWaves = wake;
  bus.ripple = (x, y) => {
    ripples.push({ x, y, age: 0 });
    wake();
  };
  bus.tintFrom = tintFrom;
}
