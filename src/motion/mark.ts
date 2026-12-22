import { $, bus, isDark, mqReduce, onReduceMotionChange, onThemeChange, onToneChange } from './env';
import { loop } from './loop';
import { type FaceName, resolveFace } from './mark-state';

export function initMark() {
  /* ---------- 左上角标志：>_< ----------
   窄屏下 .mono 被隐藏时自动休眠，不浪费帧预算。 */
  const mc = $<HTMLCanvasElement>('#mark');
  const mx = mc.getContext('2d')!;
  const mono = mc.parentElement!;
  const CW = 56;
  const CH = 44;
  const TAU = Math.PI * 2;
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const dpr = Math.min(devicePixelRatio || 1, 2);
  mc.width = CW * dpr;
  mc.height = CH * dpr;
  mx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const GAP = 1 / 8;
  let K = 0;
  const BITMAPS: Record<string, string[]> = {
    '?': ['.###.', '#...#', '...#.', '..#..', '.....', '..#..'],
    '×': ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    '★': ['..#..', '#####', '.###.', '.#.#.', '#...#'],
    '>': ['##...', '..##.', '....#', '..##.', '##...'],
    '<': ['...##', '.##..', '#....', '.##..', '...##'],
    '^': ['..#..', '.#.#.', '#...#'],
    '-': ['#####'],
    o: ['.###.', '#...#', '#...#', '#...#', '.###.'],
    '@': ['.###.', '#...#', '#.###', '#.##.', '.#...'],
    Q: ['.###.', '#...#', '#...#', '#.#.#', '.###.', '....#'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..'],
    z: ['###', '.#.', '###'],
    _: ['###'],
    ω: ['#.#.#', '.#.#.'],
    w: ['#...#', '.#.#.'],
    '﹏': ['.#.#.', '#.#.#'],
    A: ['.#.', '#.#'],
    m: ['##', '##'],
  };
  type Pt = [number, number];
  const glyphCache: Record<string, Pt[]> = {};
  function glyph(ch: string): Pt[] {
    if (glyphCache[ch]) return glyphCache[ch];
    const rows = BITMAPS[ch];
    const h = rows.length;
    const w = rows[0].length;
    const cx = w >> 1;
    const cy = h >> 1;
    const out: Pt[] = [];
    rows.forEach((r, y) => {
      [...r].forEach((c, x) => {
        if (c === '#') out.push([(x - cx) * GAP, (y - cy) * GAP]);
      });
    });
    glyphCache[ch] = out.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
    return glyphCache[ch];
  }
  const spread = (g: Pt[]) => Array.from({ length: K }, (_, i) => g[Math.floor((i * g.length) / K)]);
  const FACES: Record<FaceName, (string | null)[]> = {
    reset: ['×', '_', '×'],
    record: ['★', '_', '★'],
    lost: ['?', '_', '?'],
    prompt: ['>', '_', null],
    idle: ['>', '_', '<'],
    blink: ['-', '_', '-'],
    happy: ['^', 'ω', '^'],
    dizzy: ['@', '_', '@'],
    sleep: ['-', '_', '-'],
    wake: ['o', 'm', 'o'],
    poke0: ['>', 'ω', '<'],
    poke1: ['>', '﹏', '<'],
    poke2: ['Q', 'A', 'Q'],
    poke3: ['T', '_', 'T'],
    lightsOff: ['-', 'w', '-'],
    lightsOn: ['o', 'w', 'o'],
  };
  const LAYOUT = [
    [-5 * GAP, -GAP],
    [0, 3 * GAP],
    [5 * GAP, -GAP],
  ];
  const HIDE = [2 * GAP, 3 * GAP];

  let parts: { cur: number[][]; vel: number[][]; alpha: Float32Array }[] = [];
  let face: FaceName = 'prompt';
  let since = 0;
  let bootAt = performance.now();
  let lastInput = bootAt;
  let pokeT = -1e4;
  let pokes = 0;
  let scrollT = -1e4;
  let wakeT = -1e4;
  let themeT = -1e4;
  let themeFace: 'lightsOff' | 'lightsOn' | '' = '';
  let blinkAt = bootAt + 4000;
  let hover = false;
  let lookX = 0;
  let lookY = 0;
  let tx = 0;
  let ty = 0;
  let markCol = '#3a3f47';
  let mouthCol = '#1d5c96';
  let ready = false;
  let visible = mono.getBoundingClientRect().width > 0;

  mc.style.color = 'var(--accent)';
  const readMark = () => {
    markCol = getComputedStyle(mono).color;
    mouthCol = getComputedStyle(mc).color;
  };

  const lost = document.body.dataset.page === 'missing';
  let special: FaceName | undefined;
  let until = 0;
  function wantFace(now: number): FaceName {
    if (special && now < until) return special;
    if (lost) return 'lost';
    const calm = mqReduce.matches;
    if (now > blinkAt + 150) {
      blinkAt = now + 3000 + Math.random() * 3000;
      if (Math.random() < 0.2) blinkAt = now + 260;
    }
    return resolveFace({
      now,
      calm,
      bootAt,
      lastInput,
      pokeT,
      pokes,
      scrollT,
      wakeT,
      themeT,
      themeFace,
      hover,
      blinkAt,
    });
  }

  const touch = (now: number) => {
    if (face === 'sleep') wakeT = now;
    lastInput = now;
    go();
  };
  const targets = (f: FaceName) =>
    FACES[f].map((ch, k) => (ch ? spread(glyph(ch)).map(([x, y]) => [LAYOUT[k][0] + x, LAYOUT[k][1] + y]) : null));

  function step(now: number, dt: number, t: number) {
    const f = wantFace(now);
    if (f !== face) {
      face = f;
      icon(f);
      since = now;
    }
    const T = targets(face);
    const age = (now - since) / 1000;
    const still = mqReduce.matches;
    const lk = still ? 1 : Math.min(1, dt * 4);
    lookX += ((still ? 0 : tx) - lookX) * lk;
    lookY += ((still ? 0 : ty) - lookY) * lk;
    parts.forEach((p, k) => {
      const tg = T[k];
      for (let i = 0; i < K; i++) {
        if (!still && tg && face !== 'blink' && age < (i / K) * 0.18) continue;
        let [x, y] = tg ? tg[i] : HIDE;
        if (face === 'dizzy' && k !== 1) {
          const [cx, cy] = LAYOUT[k];
          const a = t * 5 * (k ? 1 : -1);
          const dx = x - cx;
          const dy = y - cy;
          x = cx + dx * Math.cos(a) - dy * Math.sin(a);
          y = cy + dx * Math.sin(a) + dy * Math.cos(a);
        }
        const c = p.cur[i];
        const v = p.vel[i];
        if (still) {
          c[0] = x;
          c[1] = y;
          v[0] = v[1] = 0;
          p.alpha[i] = tg ? 1 : 0;
          continue;
        }
        v[0] += ((x - c[0]) * 90 - v[0] * 12) * dt;
        v[1] += ((y - c[1]) * 90 - v[1] * 12) * dt;
        c[0] += v[0] * dt;
        c[1] += v[1] * dt;
        p.alpha[i] += ((tg ? 1 : 0) - p.alpha[i]) * Math.min(1, dt * 10);
      }
    });
  }

  function render(now: number, t: number) {
    mx.clearRect(0, 0, CW, CH);
    let ox = lookX * 0.06;
    let oy = lookY * 0.05;
    if (face.startsWith('poke')) {
      const a = (now - since) / 1000;
      ox += Math.sin(a * 48) * 0.05 * Math.max(0, 1 - a * 2.2);
    }
    if (face === 'sleep') oy += Math.sin(t * 1.6) * 0.025;
    const PITCH = 3.1;
    const PX = PITCH / GAP;
    const UX = (v: number) => CW / 2 + v * PX;
    const UY = (v: number) => CH / 2 + v * PX;
    const R = PITCH * 0.38;
    parts.forEach((p, k) => {
      let a = 1;
      if (k === 1 && (face === 'idle' || face === 'prompt' || face === 'blink') && !mqReduce.matches) {
        a = Math.sin(t * TAU * 0.9) > -0.2 ? 1 : 0.18;
      }
      mx.fillStyle = k === 1 ? mouthCol : markCol;
      for (let i = 0; i < K; i++) {
        const al = p.alpha[i] * a;
        if (al < 0.02) continue;
        const [x, y] = p.cur[i];
        mx.globalAlpha = al;
        mx.beginPath();
        mx.arc(UX(x + ox), UY(y + oy), R * (1 + x * lookX * 0.12), 0, TAU);
        mx.fill();
      }
    });
    if (face === 'sleep') {
      mx.fillStyle = markCol;
      const z = glyph('z');
      for (let j = 0; j < 3; j++) {
        const ph = (t * 0.35 + j / 3) % 1;
        const sc = 0.45 + 0.35 * ph;
        mx.globalAlpha = Math.sin(ph * Math.PI) * 0.7;
        for (const [x, y] of z) {
          mx.beginPath();
          mx.arc(UX(0.8 + ph * 0.15 + x * sc + ox), UY(-0.4 - ph * 0.3 + y * sc + oy), R * 0.55, 0, TAU);
          mx.fill();
        }
      }
    }
    mx.globalAlpha = 1;
  }

  const wakeDraw = loop((now, dt) => {
    if (!visible) return false;
    const t = (now - bootAt) / 1000;
    step(now, dt, t);
    render(now, t);
    return !mqReduce.matches;
  });
  const go = () => {
    if (ready && visible) wakeDraw();
  };

  // 仅在表情变化时画标签页图标，静态 SVG 始终留作回退。
  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  link.sizes = '32x32';
  const tile = document.createElement('canvas');
  tile.width = tile.height = 32;
  const pen = tile.getContext('2d')!;
  function icon(f: FaceName) {
    if (typeof pen.roundRect !== 'function') return;
    if (document.hidden) f = 'sleep';
    if (mqReduce.matches) f = lost ? 'lost' : 'idle';
    const eyes = (
      { sleep: 'z', blink: '-', wake: '^', happy: 'o', lost: '?', reset: '×', record: '★' } as Record<string, string>
    )[f];
    pen.clearRect(0, 0, 32, 32);
    pen.fillStyle = isDark() ? '#202630' : '#f2f5fa';
    pen.beginPath();
    pen.roundRect(0, 0, 32, 32, 8);
    pen.fill();
    pen.fillStyle = isDark() ? '#f2f5fa' : '#1d2634';
    for (const side of [-1, 1]) {
      for (const [x, y] of glyph(eyes ?? (side < 0 ? '>' : '<'))) {
        pen.fillRect(14.75 + side * 8 + (x / GAP) * 2.45, 12.75 + (y / GAP) * 2.45, 2.6, 2.6);
      }
    }
    pen.fillStyle = isDark() ? '#92c5ff' : '#1d5c96';
    pen.fillRect(12, 21, 8, 3);
    link.href = tile.toDataURL();
    link.dataset.face = f;
  }
  let resume: number;
  bus.expression = (f, duration) => {
    if (mqReduce.matches) return;
    special = f;
    until = performance.now() + duration;
    icon(f);
    go();
    clearTimeout(resume);
    resume = window.setTimeout(() => icon(wantFace(performance.now())), duration + 5);
  };
  if (typeof pen.roundRect === 'function') {
    icon(lost ? 'lost' : 'idle');
    document.head.append(link);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) icon('sleep');
      else if (mqReduce.matches) icon('idle');
      else bus.expression('wake', 950);
    });
    onThemeChange(() => icon(wantFace(performance.now())));
    onReduceMotionChange(() => icon(wantFace(performance.now())));
    // 小屏不渲染字标画布，眨眼只刷新图标，不启动逐帧绘制。
    const blink = () => {
      if (!visible && !mqReduce.matches && !document.hidden && !lost && performance.now() > until) {
        icon('blink');
        setTimeout(() => {
          if (!visible && performance.now() > until) icon('idle');
        }, 175);
      }
      setTimeout(blink, 5000 + Math.random() * 4000);
    };
    setTimeout(blink, 5000);
  }
  // 监测窄屏隐藏（display: none）与恢复，隐藏时停帧
  const syncVisibility = () => {
    visible = mono.getBoundingClientRect().width > 0;
    if (visible) go();
  };
  addEventListener('resize', syncVisibility, { passive: true });

  mono.addEventListener('pointerenter', () => {
    hover = true;
    touch(performance.now());
  });
  mono.addEventListener('pointerleave', () => {
    hover = false;
    go();
  });
  mono.addEventListener('focus', () => {
    hover = true;
    go();
  });
  mono.addEventListener('blur', () => {
    hover = false;
    go();
  });
  mono.addEventListener('click', () => {
    const now = performance.now();
    pokes = now - pokeT < 1600 ? pokes + 1 : 1;
    pokeT = now;
    touch(now);
    const b = mc.getBoundingClientRect();
    bus.ripple(b.left + b.width / 2, b.top + b.height / 2);
  });

  addEventListener(
    'pointermove',
    (e) => {
      if (!visible) return;
      const b = mc.getBoundingClientRect();
      tx = clamp((e.clientX - (b.left + b.width / 2)) / 400, -1, 1);
      ty = clamp((e.clientY - (b.top + b.height / 2)) / 400, -1, 1);
      touch(performance.now());
    },
    { passive: true },
  );
  addEventListener('keydown', () => touch(performance.now()));

  let lastY = scrollY;
  let lastS = performance.now();
  let acc = 0;
  addEventListener(
    'scroll',
    () => {
      const now = performance.now();
      acc = acc * Math.exp(-(now - lastS) / 250) + Math.abs(scrollY - lastY);
      lastY = scrollY;
      lastS = now;
      if (acc > 900) scrollT = now;
      touch(now);
    },
    { passive: true },
  );

  onThemeChange(() => {
    themeFace = isDark() ? 'lightsOff' : 'lightsOn';
    themeT = performance.now();
    readMark();
    touch(themeT);
  });
  onToneChange(() => {
    readMark();
    go();
  });
  onReduceMotionChange(go);

  Promise.resolve().then(() => {
    for (const f of Object.values(FACES)) {
      f.forEach((ch) => {
        if (ch) K = Math.max(K, glyph(ch).length);
      });
    }
    parts = [0, 1, 2].map(() => ({
      cur: Array.from({ length: K }, () => [...HIDE]),
      vel: Array.from({ length: K }, () => [0, 0]),
      alpha: new Float32Array(K),
    }));
    bootAt = lastInput = performance.now();
    readMark();
    ready = true;
    syncVisibility();
  });
}
