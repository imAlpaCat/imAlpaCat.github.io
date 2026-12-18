import type { bus, PortraitReveal, WaveLayer } from './env';

export const resetDurations = { wind: 1800, water: 1950, scan: 1750, meteors: 2200, secret: 3900 };
export type ResetKind = keyof typeof resetDurations;
export function pickReset(draw: number): ResetKind {
  if (draw < 0.4) return 'wind';
  if (draw < 0.7) return 'water';
  if (draw < 0.9) return 'scan';
  if (draw < 0.99) return 'meteors';
  return 'secret';
}

type Motion = NonNullable<typeof bus.waveEffect>;
interface Scene {
  points?: Motion;
  layer?: WaveLayer;
  reveal: PortraitReveal;
  phase?: number;
}
const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
// 每个点的速度和相位只由自身编号决定，避免逐帧取随机数造成闪烁。
function noise(i: number) {
  const v = Math.imul(i + 17, 0x45d9f3b);
  return (Math.imul(v ^ (v >>> 16), 0x45d9f3b) >>> 0) / 4294967296;
}

const ink = (dark: boolean) => (dark ? '#97cfff' : '#3576ad');
const faint = (dark: boolean) => (dark ? 'rgba(130,198,255,0)' : 'rgba(42,108,163,0)');

function wind(start: number, x: number, y: number, dark: boolean): Scene {
  const wisps = Array.from({ length: 18 }, (_, i) => ({
    height: noise(i),
    speed: 0.7 + noise(i + 40) * 0.5,
    offset: noise(i + 80),
  }));
  return {
    points(now, i, px, py, w, h) {
      const seed = noise(i);
      const delay = ((Math.abs(px - x) / w) * 0.42 + (Math.abs(py - y) / h) * 0.18) * 650 + seed * 160;
      const t = clamp((now - start - delay) / 1210);
      const lift = Math.sin(t * Math.PI);
      const drift = smooth(t);
      // 一阵向左上方的风。旧点吹远淡出，新点顺着相同风向落回格点。
      const offset = drift - (drift > 0.5 ? 1 : 0);
      const bend = Math.sin(py * 0.016 + px * 0.004 + seed * 2 - t * 5);
      return {
        x: px - offset * Math.min(820, w * 0.92) * (0.55 + seed),
        y: py - offset * (95 + seed * 105) + lift * bend * 47,
        intensity: lift * (0.12 + seed * 0.53),
        opacity: smooth(Math.abs(drift - 0.5) * 4.6),
      };
    },
    layer(ctx, now, w, h) {
      const t = (now - start) / 1760;
      ctx.lineCap = 'round';
      for (const s of wisps) {
        const u = (t - 0.2 * s.offset) * s.speed;
        if (u <= 0 || u >= 1) continue;
        const px = w * (1.18 - u * 1.46);
        const py = h * s.height + 65 * Math.sin(4 * u + s.offset * 6) - 45 * u;
        const length = 38 + 52 * s.offset;
        const streak = ctx.createLinearGradient(px, py, px + length, py);
        streak.addColorStop(0, faint(dark));
        streak.addColorStop(0.38, ink(dark));
        streak.addColorStop(1, faint(dark));
        ctx.strokeStyle = streak;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.48 * smooth((1 - t) * 6);
        ctx.lineWidth = 0.8 + s.offset * 0.65;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + 29, py + 5, px + length, py + 16 * Math.cos(u * 5));
        ctx.stroke();
      }
    },
    reveal(im) {
      // 两张画保持原位。斜向柔边叠两缕弧线，让不同高度的画面先后显现。
      const timing: KeyframeAnimationOptions = {
        duration: 1100,
        delay: Math.max(0, start + 260 - performance.now()),
        easing: 'cubic-bezier(.25,.26,.7,.94)',
        fill: 'backwards',
      };
      if (!CSS.supports('mask-image', 'linear-gradient(black, transparent)')) {
        return im.animate({ opacity: [0, 1] }, timing);
      }
      const mask = {
        maskImage: [
          'radial-gradient(ellipse 14% 28% at 50% 29%, black, transparent)',
          'radial-gradient(ellipse 13% 20% at 47% 72%, black, transparent)',
          'linear-gradient(104deg, transparent 40%, black 60%)',
        ].join(','),
        maskSize: '300% 100%',
        maskRepeat: 'no-repeat',
      };
      return im.animate(
        [
          { ...mask, maskPosition: '0% 0%' },
          { ...mask, maskPosition: '100% 0%' },
        ],
        timing,
      );
    },
  };
}

function water(start: number, x: number, y: number, dark: boolean): Scene {
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 75;
  const speed = reach / 1460;
  const front = (now: number) => (now - start - 105) * speed;
  return {
    points(now, _i, px, py) {
      const dx = px - x,
        dy = py - y;
      const r = Math.hypot(dx, dy) || 1;
      const gap = front(now) - r;
      const crest = Math.exp(-Math.abs(gap) / 94) * smooth((gap + 52) / 50) * smooth((1950 - (now - start)) / 320);
      const bend = (crest * Math.cos(gap * 0.064) * 21) / r;
      return { x: px + dx * bend, y: py + dy * bend, intensity: crest * 0.95 };
    },
    layer(ctx, now) {
      ctx.strokeStyle = ink(dark);
      const r = front(now);
      for (let i = 0; i < 3; i++) {
        const radius = r - i * 70;
        if (radius <= 0) continue;
        ctx.globalAlpha = 0.45 * (1 - i * 0.26) * smooth(radius / 54) * smooth((reach - r) / 300);
        ctx.lineWidth = 1.45 - i * 0.3;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    reveal(im) {
      const rect = im.getBoundingClientRect();
      const cx = x - rect.left,
        cy = y - rect.top;
      const distance = Math.hypot(Math.max(cx, rect.width - cx), Math.max(cy, rect.height - cy));
      const nearest = Math.hypot(Math.max(0, -cx, cx - rect.width), Math.max(0, -cy, cy - rect.height));
      const circle = (radius: number) => `circle(${radius}px at ${cx}px ${cy}px)`;
      return im.animate([{ clipPath: circle(nearest) }, { clipPath: circle(distance + 2) }], {
        delay: Math.max(0, start + 105 + nearest / speed - performance.now()),
        duration: (distance + 2 - nearest) / speed,
        fill: 'backwards',
      });
    },
  };
}

function scan(start: number, dark: boolean): Scene {
  const phase = 5 + Math.random() * 9;
  const progress = (now: number) => (now - start - 75) / 1480;
  return {
    phase,
    points(now, _i, px, py, w) {
      const gap = px - (w + 90 - progress(now) * (w + 180));
      const k = Math.max(0, 1 - Math.abs(gap) / 74);
      return { x: px, y: py + k * 8 * Math.sin(py / 39), intensity: k * k, phase: phase * smooth((gap + 37) / 74) };
    },
    layer(ctx, now, w, h) {
      const px = w + 90 - progress(now) * (w + 180);
      const light = ctx.createLinearGradient(px - 70, 0, px + 88, 0);
      light.addColorStop(0, faint(dark));
      light.addColorStop(0.44, ink(dark));
      light.addColorStop(1, faint(dark));
      ctx.fillStyle = light;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(px - 70, 0, 158, h);
      ctx.fillStyle = ink(dark);
      ctx.globalAlpha = 0.38;
      ctx.fillRect(px, 0, 1.2, h);
    },
    reveal(im) {
      const { right, width } = im.getBoundingClientRect();
      const speed = (innerWidth + 180) / 1480;
      const delay = Math.max(0, start + 75 + (innerWidth + 90 - right) / speed - performance.now());
      return im.animate([{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0%)' }], {
        duration: width / speed,
        delay,
        fill: 'backwards',
      });
    },
  };
}

function meteors(start: number, dark: boolean): Scene {
  const stars = Array.from({ length: Math.min(90, Math.ceil(innerWidth / 15) + 16) }, (_, i) => ({
    delay: noise(i) * 1020,
    x: noise(i + 150),
    y: noise(i + 312),
    size: noise(i + 701),
    gold: i % 8 === 0,
  }));
  return {
    points(now, i, px, py) {
      const t = clamp((now - start - noise(i) * 780) / 1350);
      const a = Math.sin(Math.PI * t);
      return { x: px - a * a * 18, y: py + a * a * 24, intensity: a * noise(i + 40) * 0.32 };
    },
    layer(ctx, now, w, h) {
      ctx.lineCap = 'round';
      for (const star of stars) {
        const t = (now - start - star.delay) / (790 + star.size * 380);
        if (t <= 0 || t >= 1) continue;
        const travel = (0.35 + t * 0.68) * t * Math.min(h, 710);
        const px = star.x * (w + 240) - travel * 0.72;
        const py = star.y * (h + 260) - 330 + travel;
        const length = (42 + star.size * 108) * Math.sin(Math.PI * t);
        const tx = px + length * 0.72,
          ty = py - length;
        const color = star.gold ? (dark ? '#ffdc99' : '#b47a43') : ink(dark);
        const trail = ctx.createLinearGradient(px, py, tx, ty);
        trail.addColorStop(0, color);
        trail.addColorStop(1, `${color}00`);
        ctx.strokeStyle = trail;
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.76;
        ctx.lineWidth = 0.7 + star.size * 1.35;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 1.35 + star.size * 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    reveal: (im) =>
      im.animate(
        [
          { opacity: 0, transform: 'scale(1.08)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        { duration: 900, delay: Math.max(0, start + 640 - performance.now()), fill: 'backwards', easing: 'ease-out' },
      ),
  };
}

// 5×7 点阵字模，保留 g 和 y 的下伸部分。每行的低五位对应五个点。
const letters: Record<string, number[]> = {
  Y: [17, 17, 10, 4, 4, 4, 4],
  o: [0, 0, 14, 17, 17, 17, 14],
  u: [0, 0, 17, 17, 17, 19, 13],
  c: [0, 0, 14, 17, 16, 17, 14],
  a: [0, 0, 14, 1, 15, 17, 15],
  n: [0, 0, 22, 25, 17, 17, 17],
  l: [12, 4, 4, 4, 4, 4, 14],
  w: [0, 0, 17, 17, 21, 21, 10],
  y: [0, 0, 17, 17, 17, 19, 13, 1, 14],
  s: [0, 0, 15, 16, 14, 1, 30],
  b: [16, 16, 22, 25, 17, 17, 30],
  e: [0, 0, 14, 17, 31, 16, 14],
  g: [0, 0, 15, 17, 17, 17, 15, 1, 14],
  i: [4, 0, 12, 4, 4, 4, 14],
  '.': [0, 0, 0, 0, 0, 0, 4],
};
const lines = ['You can always', 'begin again.'];
export const secretText = lines.join(' ');
function secret(start: number, dark: boolean): Scene {
  const dots: { x: number; y: number; seed: number }[] = [];
  for (const [line, words] of lines.entries()) {
    for (const [i, ch] of [...words].entries()) {
      letters[ch]?.forEach((row, j) => {
        for (let col = 0; col < 5; col++)
          if (row & (16 >> col)) {
            dots.push({ x: i * 6 + col - words.length * 3 + 1, y: line * 13 + j - 10, seed: noise(dots.length) });
          }
      });
    }
  }
  return {
    layer(ctx, now, w, h) {
      const ms = now - start;
      const unit = Math.min(9, w / 96, h / 36);
      ctx.fillStyle = dark ? '#c6e4ff' : '#285980';
      ctx.beginPath();
      for (const p of dots) {
        const enter = smooth((ms - 140 - p.seed * 410) / 725);
        const leave = smooth((ms - 2580 - p.seed * 380) / 840);
        const visible = enter - leave;
        if (visible <= 0.001) continue;
        const x = w / 2 + p.x * unit + (p.seed - 0.5) * (1 - visible) * w * 0.7;
        const y = h / 2 + p.y * unit + (1 - enter - leave) * h * (0.22 + 0.4 * p.seed);
        const r = unit * 0.39 * visible;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    },
    reveal: (im) =>
      im.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: Math.max(0, start + 1100 - performance.now()),
        duration: 500,
        fill: 'backwards',
      }),
  };
}

export function resetScene(kind: ResetKind, start: number, x: number, y: number, dark: boolean): Scene {
  switch (kind) {
    case 'wind':
      return wind(start, x, y, dark);
    case 'water':
      return water(start, x, y, dark);
    case 'scan':
      return scan(start, dark);
    case 'meteors':
      return meteors(start, dark);
    case 'secret':
      return secret(start, dark);
  }
}
