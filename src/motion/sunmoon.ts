import { $, mqDark, mqReduce, root } from './env';

export function initSunMoon() {
  const themeBtn = $('#theme');

  /* ---------- 右上角开关：点阵的太阳和月亮 ----------
   和左上角的 >_< 用同一种点阵：浅色时是太阳（圆盘 + 八道光），深色时是一弯月牙。
   切换时同一批点一边转一边流到新形状；太阳的光芒有一道亮光慢慢绕圈，悬停时光芒往外伸；月亮悬停时旁边亮起两颗小星。 */
  {
    const cv = $<HTMLCanvasElement>('#sunmoon'),
      g = cv.getContext('2d')!,
      S = 40,
      TAU = Math.PI * 2,
      P = 3.1; // P：点距（px）
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = cv.height = S * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cells = (test: (x: number, y: number) => boolean) => {
      const o = [];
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
    const sunDisc = cells((x, y) => x * x + y * y <= 5.3),
      moon = cells((x, y) => x * x + y * y <= 17.6 && (x - 1.8) ** 2 + (y + 1.6) ** 2 > 11.6);
    const byAngle = (a: number[][]) => a.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
    const sun = [...byAngle(sunDisc).map((c) => [...c, 0]), ...RAYS.map((c, i) => [...c, 1, i])]; // 第三位：是不是光芒；第四位：第几道光芒
    const K = Math.max(sun.length, moon.length),
      fitK = (a: number[][]) => Array.from({ length: K }, (_, i) => a[Math.floor((i * a.length) / K)]);
    const SUN = fitK(sun),
      MOON = fitK(byAngle(moon).map((c) => [...c, 0]));
    const cur = SUN.map((c) => [c[0], c[1]]),
      vel = SUN.map(() => [0, 0]);
    let dark: boolean | null = null,
      since = 0,
      hov = 0,
      hovT = 0,
      raf = 0,
      last = performance.now();
    const isDarkNow = () => (root.dataset.theme ? root.dataset.theme === 'dark' : mqDark.matches);
    function frame(now: number) {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000),
        t = now / 1000;
      last = now;
      const still = mqReduce.matches;
      const d = isDarkNow();
      if (d !== dark) {
        if (dark !== null) since = now;
        dark = d;
      }
      hov += (hovT - hov) * Math.min(1, dt * 8);
      const T = dark ? MOON : SUN,
        age = (now - since) / 1000,
        spin = still ? 0 : (-Math.PI / 2) * Math.max(0, 1 - age / 0.6) ** 2; // 切换的那 0.6 秒里整体转过来
      let moving = false;
      for (let i = 0; i < K; i++) {
        let [x, y] = T[i];
        const ray = T[i][2];
        if (ray) {
          // 悬停：光芒往外伸
          x *= 1 + 0.18 * hov;
          y *= 1 + 0.18 * hov;
        }
        const cs = Math.cos(spin),
          sn = Math.sin(spin),
          tx = x * cs - y * sn,
          ty = x * sn + y * cs,
          c = cur[i],
          v = vel[i];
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
      const col = getComputedStyle(themeBtn).color;
      g.fillStyle = col;
      for (let i = 0; i < K; i++) {
        const [, , ray, ri] = T[i];
        let a = 1;
        if (ray && !dark && !still) a = 0.45 + 0.55 * Math.max(0, Math.cos(t * 1.4 - (ri / 8) * TAU)) ** 3; // 一道亮光绕着光芒慢慢转
        g.globalAlpha = a;
        g.beginPath();
        g.arc(S / 2 + cur[i][0] * P, S / 2 + cur[i][1] * P, P * 0.38, 0, TAU);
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
      // 太阳的光一直在绕、月亮悬停时星星在闪，所以这两种情况持续画；其余情况点停稳了就停下
      if (!still && !document.hidden && (moving || !dark || hov > 0.02 || hovT)) raf = requestAnimationFrame(frame);
    }
    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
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
    new MutationObserver(kick).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    mqDark.addEventListener('change', kick);
    document.addEventListener('visibilitychange', kick);
    mqReduce.addEventListener('change', kick);
    dark = isDarkNow();
    if (dark)
      MOON.forEach((c, i) => {
        cur[i][0] = c[0];
        cur[i][1] = c[1];
      });
    kick();
  }
}
