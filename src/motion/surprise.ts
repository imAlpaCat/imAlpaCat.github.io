import { bus, mqReduce, root } from './env';
import './surprise.css';

const smooth = (t: number) => {
  const u = Math.max(0, Math.min(t, 1));
  return u * u * (3 - 2 * u);
};

// 原创点阵轮廓，耳朵、卷毛、猫脸和蓬松的长颈。
function alpaca() {
  const dots: number[][] = [];
  function line(points: number[][]) {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        [a, b] = points[i];
      const steps = Math.ceil(Math.hypot(a - x, b - y));
      for (let k = 0; k < steps; k++) dots.push([x + ((a - x) * k) / steps, y + ((b - y) * k) / steps]);
    }
  }
  for (const side of [-1, 1]) {
    const stroke = (points: number[][]) => line(points.map(([x, y]) => [x * side, y]));
    stroke([
      [0, -12],
      [2, -14],
      [4, -14],
      [6, -12],
      [10, -18],
      [12, -17],
      [11, -8],
      [14, -5],
      [13, -3],
      [15, -1],
      [14, 2],
      [11, 4],
      [8, 5],
      [7, 11],
      [9, 13],
      [8, 16],
      [5, 17],
      [3, 16],
      [0, 18],
    ]);
    stroke([
      [8, -10],
      [10, -13],
      [9, -8],
    ]);
    stroke([
      [8, -6],
      [5, -4],
      [8, -2],
    ]);
    stroke([
      [0, -1],
      [1, 1],
      [3, 1],
      [4, 0],
    ]);
    stroke([
      [9, 0],
      [16, -1],
    ]);
    stroke([
      [10, 2],
      [16, 4],
    ]);
    stroke([
      [7, 5],
      [4, 7],
      [2, 6],
      [0, 8],
    ]);
  }
  return dots;
}
let busy = false;
function message(text: string) {
  const note = document.createElement('div');
  note.className = 'reset-note';
  note.role = 'status';
  note.textContent = text;
  document.body.append(note);
  setTimeout(() => note.remove(), 2300);
}

export function surprise(target?: HTMLElement) {
  if (busy) return;
  const reset = !!target;
  const rect = target === document.body ? undefined : target?.getBoundingClientRect();
  const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
  const y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
  const change = () => {
    document.querySelector<HTMLButtonElement>('#shuffle:not([hidden])')?.click();
    if (document.body.dataset.page === 'missing') bus.resetRunner();
    if (Math.random() < 0.025)
      message(document.body.dataset.lang === 'en' ? 'Every reset is a new beginning.' : '又活了一次。');
  };
  const canvas = document.getElementById('waves');
  if (mqReduce.matches || !canvas) {
    if (reset) change();
    else message(' /ᐠ > ω < ᐟ\\  ·  AlpaCat');
    return;
  }
  busy = true;
  const start = performance.now();
  const duration = reset ? 1800 : 3400;
  const dots = reset ? [] : alpaca();
  root.dataset.surprise = reset ? 'reset' : 'cat';
  if (reset) {
    bus.expression('reset', 650);
    setTimeout(() => bus.expression('blink', 340), 470);
    setTimeout(() => {
      bus.expression('wake', 640);
      change();
    }, 815);
    if (target?.matches('[data-reset]'))
      target.animate({ transform: ['translateY(0)', 'translateY(2px)', 'translateY(0)'] }, { duration: 350 });
  }
  bus.waveEffect = (now, index, px, py, w, h) => {
    const ms = now - start;
    if (reset) {
      const d = Math.hypot(px - x, py - y) / Math.hypot(w, h);
      const amount = smooth((ms - d * 145) / 490) * (1 - smooth((ms - 775 - d * 175) / 820));
      const twist = amount * (1 - amount) * 1.8;
      const u = (px - x) * (1 - amount),
        v = (py - y) * (1 - amount);
      return {
        x: x + u * Math.cos(twist) - v * Math.sin(twist),
        y: y + u * Math.sin(twist) + v * Math.cos(twist),
        intensity: amount * 0.55,
      };
    }
    const [a, b] = dots[index % dots.length];
    const unit = Math.min(w / 50, h / 52, 11);
    const amount = smooth((ms - (index % 240)) / 780) * (1 - smooth((ms - 2250 - (index % 220)) / 900));
    const emphasis = index < dots.length ? 1 : 0.03;
    return {
      x: px + (w / 2 + a * unit - px) * amount,
      y: py + (h / 2 + b * unit - py) * amount,
      intensity: amount * emphasis,
    };
  };
  bus.wakeWaves();
  setTimeout(() => {
    delete root.dataset.surprise;
    bus.waveEffect = undefined;
    busy = false;
    bus.wakeWaves();
  }, duration);
}
