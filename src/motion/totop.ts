import { $, cssVar, mqReduce, onReduceMotionChange, onThemeChange } from './env';
import { follow, loop } from './loop';

export function initTotop() {
  /* ---------- 返回顶部：右下角点阵箭头 + 阅读进度尾迹 ---------- */
  const btn = $('#totop');
  const cv = $<HTMLCanvasElement>('#totop canvas');
  const Wd = 36;
  const Hd = 46;
  const P = 3.6;
  const R = 1.55;
  const TAU = Math.PI * 2;
  const g = cv.getContext('2d')!;
  const k = Math.min(devicePixelRatio || 1, 2);
  cv.width = Wd * k;
  cv.height = Hd * k;
  g.setTransform(k, 0, 0, k, 0, 0);

  const HEAD = [
    [0, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
    [-2, 2],
    [-1, 2],
    [1, 2],
    [2, 2],
    [-3, 3],
    [-2, 3],
    [2, 3],
    [3, 3],
  ];
  const TAIL = 7;

  let markColor = cssVar('mark');
  let hov = 0;
  let hovT = 0;
  let fly = -1;
  let lastProg = -1;

  const ease = (t: number) => 1 - (1 - t) ** 3;
  const frame = (now: number, dt: number) => {
    const on = scrollY > innerHeight * 0.8;
    btn.classList.toggle('on', on);
    if (!on && fly < 0 && hov < 0.01) return false;

    const max = document.documentElement.scrollHeight - innerHeight;
    const prog = max > 0 ? Math.min(1, scrollY / max) : 0;
    const still = mqReduce.matches;
    hov += (hovT - hov) * follow(0.2, dt);
    g.clearRect(0, 0, Wd, Hd);

    let lift = 0;
    let fa = 1;
    if (fly > 0) {
      const t = (now - fly) / 700;
      if (t >= 1) fly = -1;
      else {
        lift = -ease(Math.min(1, t / 0.6)) * 34;
        fa = t < 0.6 ? 1 - t / 0.6 : 0;
      }
    }
    const base = 0.62 + 0.38 * hov;
    const gp = still ? -9 : 2 + TAIL - (((now / 1000) % 4.5) / 0.9) * (TAIL + 4);
    const shine = (row: number) => Math.max(0, 1 - Math.abs(row - gp) / 1.4);

    g.fillStyle = markColor;
    const put = (x: number, y: number, r: number, a: number) => {
      g.globalAlpha = fa * Math.min(1, a);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    };
    for (const [x, y] of HEAD) {
      const s = shine(y);
      put(Wd / 2 + x * P, 5 + y * P + lift, R * (1 + 0.15 * s), 0.86 * base + 0.3 * s);
    }
    const n = 2 + prog * (TAIL - 2);
    for (let i = 0; i < TAIL; i++) {
      const vis = Math.min(1, Math.max(0, n - i));
      if (!vis) break;
      const t = i / TAIL;
      const row = 2 + i;
      const s = shine(row);
      const flow = still ? 0 : hov * Math.max(0, Math.sin(i * 0.9 + now / 140));
      put(
        Wd / 2,
        5 + row * P + lift * (1 - 0.1 * i),
        R * (1 - t * 0.8) * (1 + 0.15 * s + 0.35 * flow),
        (0.86 * (1 - t * 0.55) * base + 0.3 * s) * vis,
      );
    }
    g.globalAlpha = 1;
    const more = Math.abs(hovT - hov) > 0.01 || fly > 0 || (!still && on) || prog !== lastProg;
    lastProg = prog;
    return more;
  };

  let scrollingUntil = 0;
  const kick = loop(frame, { fps: 30, fullRate: (now) => now < scrollingUntil || fly > 0 || hovT > 0 || hov > 0.01 });
  addEventListener(
    'scroll',
    () => {
      scrollingUntil = performance.now() + 120;
      kick();
    },
    { passive: true },
  );
  addEventListener('resize', kick);
  btn.addEventListener('pointerenter', () => {
    hovT = 1;
    kick();
  });
  btn.addEventListener('pointerleave', () => {
    hovT = 0;
    kick();
  });
  btn.addEventListener('focus', () => {
    hovT = 1;
    kick();
  });
  btn.addEventListener('blur', () => {
    hovT = 0;
    kick();
  });
  btn.addEventListener('click', () => {
    fly = mqReduce.matches ? -1 : performance.now();
    scrollTo({ top: 0, behavior: mqReduce.matches ? 'auto' : 'smooth' });
    kick();
  });
  onThemeChange(() => {
    markColor = cssVar('mark');
    kick();
  });
  onReduceMotionChange(kick);
  kick();
}
