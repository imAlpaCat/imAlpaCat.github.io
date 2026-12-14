import { $, bus, isDark, mqDark, mqReduce, root } from './env';

export function initWaves() {
  /* ---------- 背景：点阵海浪 ----------
   每个点的大小和浓淡由几道不同方向、不同速度的正弦波叠加决定，看起来像缓慢起伏的水面；
   正文那一栏底下压淡（mask），两侧留白处最浓；指针附近的点被推开，点击会荡开一圈涟漪。
   越往页面下方海越平静：按点在整页里的位置把浪高压低，读到页尾几乎是一片平静的水面，接上小恐龙的地平线。
   点的颜色带一点当前插画的主色（见 tintFrom），换图时慢慢过渡过去。
   系统开了"减少动态效果"时只画一帧静止的。 */
  const cv = $<HTMLCanvasElement>('#waves'),
    ctx = cv.getContext('2d')!;
  const TAU2 = Math.PI * 2;
  let W = 0,
    H = 0,
    GAP = 16,
    pts = new Float32Array(0),
    col = '#4f6f92',
    raf = 0,
    last = 0,
    baseRGB = [79, 111, 146],
    curRGB: number[] | null = null,
    tint: number | null = null;
  const t0 = performance.now();
  const ptr = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, on: 0, onT: 0 },
    ripples: { x: number; y: number; age: number }[] = [];
  const probe = document.createElement('i');
  probe.hidden = true;
  document.body.append(probe);
  const readCol = () => {
    probe.style.color = 'var(--wave)';
    baseRGB = getComputedStyle(probe)
      .color.match(/[\d.]+/g)!
      .slice(0, 3)
      .map(Number);
  };
  const isDk = isDark;
  // 插画取色：缩成 24×32 的小图，挑饱和、不太暗也不太亮的像素，按饱和度加权统计色相直方图，取最多的那一档（取平均会把红蓝两色混成发灰的紫）。
  // 得到的色相只用来给点阵染色（固定的饱和度和亮度，按主题分深浅），按六四开和原来的蓝灰色混合，所以再艳的画也只是微微泛色。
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
    } // 跨域的原图读不了像素：保持原来的蓝灰色（纯装饰，不影响内容）
    const bins = new Float32Array(24),
      hs = new Float32Array(24);
    let sw = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] / 255,
        gg = d[i + 1] / 255,
        b = d[i + 2] / 255,
        mx = Math.max(r, gg, b),
        mn = Math.min(r, gg, b),
        sat = mx ? (mx - mn) / mx : 0;
      if (sat < 0.22 || mx < 0.25 || mx > 0.97) continue;
      let h = mx === r ? (gg - b) / (mx - mn) : mx === gg ? 2 + (b - r) / (mx - mn) : 4 + (r - gg) / (mx - mn);
      h = ((h * Math.PI) / 3 + TAU2) % TAU2;
      const w = sat * sat,
        k = Math.floor((h / TAU2) * 24) % 24;
      bins[k] += w;
      hs[k] += h * w;
      sw += w;
    }
    let best = 0;
    for (let k = 1; k < 24; k++)
      if (
        bins[k] + 0.5 * (bins[(k + 1) % 24] + bins[(k + 23) % 24]) >
        bins[best] + 0.5 * (bins[(best + 1) % 24] + bins[(best + 23) % 24])
      )
        best = k;
    tint = sw > 3 ? hs[best] / bins[best] : null;
    wake();
  }
  const hsl = (h: number, S: number, L: number) => {
    const f = (n: number) => {
      const k = (n + h / (Math.PI / 6)) % 12;
      return 255 * (L - S * Math.min(L, 1 - L) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return [f(0), f(8), f(4)];
  };
  const targetRGB = () => {
    if (tint === null) return baseRGB;
    const t = hsl(tint, 0.38, isDk() ? 0.66 : 0.46);
    return baseRGB.map((v, i) => v * 0.6 + t[i] * 0.4);
  };
  function layout() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    GAP = W < 600 ? 18 : 16;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = Math.ceil(W / GAP) + 1,
      rows = Math.ceil(H / GAP) + 1;
    pts = new Float32Array(cols * rows * 3);
    // 每个点存 x、y 和正文遮罩（正文栏底下 .3，两侧 1，中间平滑过渡）
    const half = Math.min(W, 880) / 2,
      soft = W < 900 ? 0 : 1;
    for (let r = 0, i = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = c * GAP + ((r % 2) * GAP) / 2,
          y = r * GAP;
        const e = Math.min(1, Math.max(0, (Math.abs(x - W / 2) - half + 80) / 220));
        pts[i++] = x;
        pts[i++] = y;
        pts[i++] = soft ? 0.3 + 0.7 * e * e * (3 - 2 * e) : 0.42;
      }
  }
  // 三道波：主浪斜着往右上走、被一道慢波扭弯；一道交叉浪；一道细碎的短波。返回 -1..1
  const wave = (x: number, y: number, t: number) =>
    0.55 * Math.sin(x * 0.0055 - y * 0.0032 + t * 0.55 + 1.4 * Math.sin(y * 0.0035 + x * 0.001 - t * 0.18)) +
    0.3 * Math.sin((x + y * 1.6) * 0.0042 - t * 0.8) +
    0.15 * Math.sin(x * 0.013 + y * 0.009 + t * 1.1);
  const B = 10,
    buckets = Array.from({ length: B }, (): number[] => []);
  function frame(now: number) {
    raf = 0;
    const still = mqReduce.matches;
    // 跟屏幕刷新走（60 帧）；下面几处平滑系数原来按 30 帧调的，用 e(k) 按实际帧间隔换算，快慢不随帧率变
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    const e = (k: number) => 1 - (1 - k) ** (dt * 30);
    const t = (now - t0) / 1000,
      dark = root.dataset.theme ? root.dataset.theme === 'dark' : mqDark.matches,
      base = dark ? 0.62 : 0.42;
    ptr.sx += (ptr.x - ptr.sx) * e(0.2);
    ptr.sy += (ptr.y - ptr.sy) * e(0.2);
    ptr.on += (ptr.onT - ptr.on) * e(0.08);
    for (const r of ripples) r.age += dt;
    while (ripples.length && ripples[0].age > 2) ripples.shift();
    for (const b of buckets) b.length = 0;
    // 平静程度：点在整页的相对位置从 30% 到 95%，浪高从原来降到不到两成（平滑过渡）
    const docH = document.documentElement.scrollHeight || 1,
      sy0 = scrollY,
      calmAt = (y: number) => {
        let u = ((y + sy0) / docH - 0.3) / 0.65;
        u = Math.min(1, Math.max(0, u));
        return u * u * (3 - 2 * u);
      };
    const tg = targetRGB();
    if (!curRGB) curRGB = tg.slice();
    for (let i = 0; i < 3; i++) curRGB[i] += (tg[i] - curRGB[i]) * (still ? 1 : e(0.05)); // 换图后约一秒半慢慢变过去
    col = `rgb(${curRGB.map(Math.round).join(',')})`;
    for (let i = 0; i < pts.length; i += 3) {
      let x = pts[i],
        y = pts[i + 1];
      const m = pts[i + 2];
      const calm = calmAt(y),
        h = wave(x, y, t) * (1 - 0.82 * calm);
      let v = (h + 1) / 2;
      v = v * v * (3 - 2 * v);
      let size = 0.45 + 1.55 * v * v,
        a = (0.12 + 0.88 * v) * m * base;
      y += Math.cos(h * 2.2) * 2.2 * (1 - calm);
      if (!still && ptr.on > 0.01) {
        const dx = x - ptr.sx,
          dy = y - ptr.sy,
          d2 = dx * dx + dy * dy;
        if (d2 < 19600) {
          const d = Math.sqrt(d2) || 1,
            f = (1 - d / 140) ** 2 * ptr.on;
          x += (dx / d) * f * 14;
          y += (dy / d) * f * 14;
          size += f * 0.6;
        }
      }
      for (const r of ripples) {
        const dx = x - r.x,
          dy = y - r.y,
          d = Math.sqrt(dx * dx + dy * dy) || 1,
          band = d - r.age * 320;
        if (band > -40 && band < 40) {
          const k = Math.cos(((band / 40) * Math.PI) / 2) * (1 - r.age / 2) ** 1.5;
          x += (dx / d) * k * 8;
          y += (dy / d) * k * 8;
          size += k * 0.8;
          a += k * 0.2 * base;
        }
      }
      // 越靠近屏幕顶端越淡（24px 以上几乎没有，120px 以下恢复），顶栏那一整条自然安静下来，不单独给标志挖洞
      if (y < 120) {
        const u = Math.max(0, (y - 24) / 96);
        a *= u * u * (3 - 2 * u);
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
    if (!still && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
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
    },
    { passive: true },
  );
  addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as Element).closest('a,button')) return;
      ripples.push({ x: e.clientX, y: e.clientY, age: 0 });
      if (ripples.length > 6) ripples.shift();
      wake();
    },
    { passive: true },
  );
  root.addEventListener('mouseleave', () => {
    ptr.onT = 0;
  });
  const onTheme = () => {
    readCol();
    wake();
  };
  let rt: ReturnType<typeof setTimeout> | undefined;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      layout();
      wake();
    }, 120);
  });
  document.addEventListener('visibilitychange', wake);
  addEventListener('scroll', wake, { passive: true });
  mqReduce.addEventListener('change', wake);
  mqDark.addEventListener('change', onTheme);
  new MutationObserver(onTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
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
