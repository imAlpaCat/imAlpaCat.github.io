import { bus, isDark, mqReduce, root } from './env';
import { pickReset, resetDurations, resetScene, secretText, smooth } from './reset';
import './surprise.css';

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
function message(text: string, spokenOnly = false) {
  const note = document.createElement('div');
  note.className = spokenOnly ? 'sr-only' : 'reset-note';
  note.role = 'status';
  note.textContent = text;
  document.body.append(note);
  setTimeout(() => note.remove(), 2300);
}

export function surprise(target?: HTMLElement) {
  if (busy) return;
  const kind = target ? pickReset(Math.random()) : 'cat';
  if (mqReduce.matches || !document.getElementById('waves')) {
    if (kind === 'cat') return message(' /ᐠ > ω < ᐟ\\  ·  AlpaCat');
    bus.shufflePortrait();
    if (document.body.dataset.page === 'missing') bus.resetRunner();
    if (kind === 'secret') message(secretText);
    return;
  }
  busy = true;
  const start = performance.now();
  const duration = kind === 'cat' ? 3400 : resetDurations[kind];
  root.dataset.surprise = kind === 'cat' ? 'cat' : 'reset';
  let phase = 0;
  if (kind === 'cat') {
    const dots = alpaca();
    bus.waveEffect = (now, index, px, py, w, h) => {
      const ms = now - start;
      const [a, b] = dots[index % dots.length];
      const unit = Math.min(w / 50, h / 52, 11);
      const amount = smooth((ms - (index % 240)) / 780) * (1 - smooth((ms - 2250 - (index % 220)) / 900));
      // 轮廓只需一组点。其余点留在背景轻轻退去，避免同一位置反复叠印。
      if (index >= dots.length) return { x: px, y: py, intensity: 0, opacity: 1 - amount * 0.88 };
      const arc = Math.sin(amount * Math.PI) * ((index % 13) - 6) * unit;
      return {
        x: px + (w / 2 + a * unit - px) * amount + arc,
        y: py + (h / 2 + b * unit - py) * amount,
        intensity: amount,
      };
    };
  } else {
    root.dataset.resetEffect = kind;
    if (kind === 'secret') message(secretText, true);
    const rect = target === document.body ? undefined : target?.getBoundingClientRect();
    const scene = resetScene(
      kind,
      start,
      rect ? rect.left + rect.width / 2 : innerWidth / 2,
      rect ? rect.top + rect.height / 2 : innerHeight / 2,
      isDark(),
    );
    phase = scene.phase ?? 0;
    bus.waveEffect = scene.points;
    bus.waveLayer = scene.layer;
    bus.shufflePortrait((im) =>
      mqReduce.matches || performance.now() - start > duration ? undefined : scene.reveal(im),
    );
    if (document.body.dataset.page === 'missing') bus.resetRunner();
    bus.expression(
      kind === 'wind' ? 'blink' : kind === 'meteors' || kind === 'secret' ? 'record' : 'wake',
      Math.round(duration * 0.62),
    );
    if (target?.matches('[data-reset]'))
      target.animate(
        { transform: ['translateY(0)', 'translateY(1.5px)', 'translateY(0)'] },
        {
          duration: 280,
          easing: 'ease-out',
        },
      );
  }
  bus.wakeWaves();
  setTimeout(() => {
    delete root.dataset.surprise;
    delete root.dataset.resetEffect;
    bus.wavePhase += phase;
    bus.waveLayer = undefined;
    bus.waveEffect = undefined;
    busy = false;
    bus.wakeWaves();
  }, duration);
}
