import { $, isDark, mqReduce, onReduceMotionChange, onThemeChange, onToneChange } from './env';
import { loop } from './loop';

export function initSunMoon() {
  /* ---------- 右上角开关：点阵的太阳和月亮 ----------
   浅色时是太阳（圆盘 + 八道光），深色时是一弯月牙；切换时同一批点旋转流到新形状。 */
  const themeBtn = $('#theme');
  const cv = $<HTMLCanvasElement>('#sunmoon');
  const g = cv.getContext('2d')!;
  const S = cv.clientWidth;
  const TAU = Math.PI * 2;
  const P = S / 12;
  const dpr = 2;
  cv.width = cv.height = S * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cells = (test: (x: number, y: number) => boolean) => {
    const o: number[][] = [];
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (test(x, y)) o.push([x, y]);
    return o;
  };
  const RAYS = [
    [4, 0],
    [3, 3],
    [0, 4],
    [-3, 3],
    [-4, 0],
    [-3, -3],
    [0, -4],
    [3, -3],
  ];
  const sunDisc = cells((x, y) => x * x + y * y <= 5.3);
  const moon = cells((x, y) => x * x + y * y <= 17.6 && (x - 1.8) ** 2 + (y + 1.6) ** 2 > 11.6);
  const byAngle = (a: number[][]) => a.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
  const sun = [...byAngle(sunDisc).map((c) => [...c, 0]), ...RAYS.map((c, i) => [...c, 1, i])];
  const K = Math.max(sun.length, moon.length);
  const fitK = (a: number[][]) => Array.from({ length: K }, (_, i) => a[Math.floor((i * a.length) / K)]);
  const SUN = fitK(sun);
  const MOON = fitK(byAngle(moon).map((c) => [...c, 0]));
  const cur = SUN.map((c) => [c[0], c[1]]);
  const vel = SUN.map(() => [0, 0]);

  let dark: boolean | null = null;
  let since = 0;
  let hov = 0;
  let hovT = 0;
  let col = getComputedStyle(cv).color;
  const readCol = () => {
    col = getComputedStyle(cv).color;
  };

  function frame(now: number, dt: number) {
    const t = now / 1000;
    const still = mqReduce.matches;
    const d = isDark();
    if (d !== dark) {
      if (dark !== null) since = now;
      dark = d;
    }
    hov += (hovT - hov) * Math.min(1, dt * 8);
    const T = dark ? MOON : SUN;
    const age = (now - since) / 1000;
    const spin = still ? 0 : (-Math.PI / 2) * Math.max(0, 1 - age / 0.6) ** 2;
    let moving = false;
    for (let i = 0; i < K; i++) {
      let [x, y] = T[i];
      const ray = T[i][2];
      if (ray) {
        x *= 1 + 0.06 * hov;
        y *= 1 + 0.06 * hov;
      }
      const cs = Math.cos(spin);
      const sn = Math.sin(spin);
      const tx = x * cs - y * sn;
      const ty = x * sn + y * cs;
      const c = cur[i];
      const v = vel[i];
      if (still) {
        c[0] = tx;
        c[1] = ty;
        continue;
      }
      if (age < (i / K) * 0.15) continue;
      v[0] += ((tx - c[0]) * 110 - v[0] * 13) * dt;
      v[1] += ((ty - c[1]) * 110 - v[1] * 13) * dt;
      c[0] += v[0] * dt;
      c[1] += v[1] * dt;
      if (Math.abs(v[0]) + Math.abs(v[1]) > 0.02 || Math.abs(tx - c[0]) + Math.abs(ty - c[1]) > 0.01) moving = true;
    }

    g.clearRect(0, 0, S, S);
    g.fillStyle = col;
    for (let i = 0; i < K; i++) {
      const [, , ray, ri] = T[i];
      let a = 1;
      if (ray && !dark && !still) a = 0.45 + 0.55 * Math.max(0, Math.cos(t * 1.4 - (ri / 8) * TAU)) ** 3;
      g.globalAlpha = a;
      g.beginPath();
      g.arc(S / 2 + cur[i][0] * P, S / 2 + cur[i][1] * P, P * 0.42, 0, TAU);
      g.fill();
    }
    if (dark && hov > 0.02) {
      g.globalAlpha = hov * (0.6 + 0.4 * Math.sin(t * 3));
      for (const [x, y, r] of [
        [-4.2, -3.4, 0.32],
        [-2.6, 4.3, 0.26],
      ]) {
        g.beginPath();
        g.arc(S / 2 + x * P, S / 2 + y * P, P * r * 1.2, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    return !still && (moving || !dark || hov > 0.02 || hovT > 0);
  }

  const kick = loop(frame);
  themeBtn.addEventListener('pointerenter', () => {
    hovT = 1;
    kick();
  });
  themeBtn.addEventListener('pointerleave', () => {
    hovT = 0;
    kick();
  });
  themeBtn.addEventListener('focus', () => {
    hovT = 1;
    kick();
  });
  themeBtn.addEventListener('blur', () => {
    hovT = 0;
    kick();
  });
  onThemeChange(() => {
    readCol();
    kick();
  });
  onToneChange(() => {
    readCol();
    kick();
  });
  onReduceMotionChange(kick);
  dark = isDark();
  if (dark) {
    MOON.forEach((c, i) => {
      cur[i][0] = c[0];
      cur[i][1] = c[1];
    });
  }
  readCol();
  kick();
}
