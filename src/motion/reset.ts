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
        const angle = 4 * u + s.offset * 6;
        const py = h * s.height + 65 * Math.sin(angle) - 45 * u;
        const length = 38 + 52 * s.offset;
        const du = length / (w * 1.46);
        const tail = py + 65 * (Math.sin(angle - 4 * du) - Math.sin(angle)) + 45 * du;
        const streak = ctx.createLinearGradient(px, py, px + length, tail);
        streak.addColorStop(0, faint(dark));
        streak.addColorStop(0.38, ink(dark));
        streak.addColorStop(1, faint(dark));
        ctx.strokeStyle = streak;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.48 * smooth((1 - t) * 6);
        ctx.lineWidth = 0.8 + s.offset * 0.65;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + length / 2, py + ((45 - 260 * Math.cos(angle)) * du) / 2, px + length, tail);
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

// 点阵与插画共用传播曲线。慢网下给迟到的插画保留一段淡入，不让遮罩直接跳到终点。
function revealWithMask(
  im: HTMLImageElement,
  start: number,
  duration: number,
  maskImage: string,
  position: (t: number) => Keyframe,
) {
  const elapsed = performance.now() - start;
  if (elapsed > duration * 0.55 || !CSS.supports('mask-image', maskImage)) {
    return im.animate({ opacity: [0, 1] }, { duration: 520, easing: 'ease-in-out' });
  }
  const frames = Array.from({ length: 25 }, (_, i) => ({
    maskImage,
    maskRepeat: 'no-repeat',
    ...position(i / 24),
  }));
  const animation = im.animate(frames, { duration, delay: -elapsed, fill: 'backwards' });
  // 即使波前已到达插画，第一帧也从原图开始。
  im.animate({ opacity: [0, 1] }, { duration: 240, easing: 'ease-out' });
  return animation;
}

function water(start: number, x: number, y: number): Scene {
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const duration = 1690;
  const radius = (t: number) => (reach + 110) * t * (1.38 - 0.38 * t);
  return {
    points(now, _i, px, py) {
      const dx = px - x,
        dy = py - y;
      const r = Math.sqrt(dx * dx + dy * dy);
      const t = clamp((now - start) / duration);
      // 波峰推动水面，后方较弱的回流把点拉回。远处波长变长，振幅变小。
      const gap = (radius(t) - r) / (33 + t * 23);
      if (gap < -2 || gap > 5) return { x: px, y: py, intensity: 0 };
      const envelope = (smooth(t * 14) * (1 - smooth((now - start - 1280) / 640))) / (1 + t * 0.82);
      const crest = Math.exp(-gap * gap);
      const echo = Math.exp(-((gap - 1.95) ** 2) * 0.68);
      const slope = (crest - 0.57 * echo) * envelope;
      const shift = (slope * 23) / Math.max(r, 32);
      return {
        x: px + dx * shift,
        y: py + dy * shift,
        intensity: (0.72 * crest + 0.2 * echo) * envelope,
        opacity: 1 - 0.35 * echo * envelope,
      };
    },
    reveal(im) {
      const rect = im.getBoundingClientRect();
      const cx = x - rect.left,
        cy = y - rect.top;
      const farthest = Math.hypot(Math.max(cx, rect.width - cx), Math.max(cy, rect.height - cy));
      const cover = (farthest + 2) / 0.76;
      return revealWithMask(im, start, duration, 'radial-gradient(closest-side, black 76%, transparent 100%)', (t) => {
        // 波峰落在柔边中央。窄屏上插画可能部分在视口外，末段补足覆盖范围。
        const front = Math.min(cover, radius(t) / 0.88);
        const r = Math.max(1, front + (cover - front) * smooth((t - 0.76) / 0.24));
        return { maskSize: `${2 * r}px ${2 * r}px`, maskPosition: `${cx - r}px ${cy - r}px` };
      });
    },
  };
}

function scan(start: number, dark: boolean): Scene {
  const phase = 5 + Math.random() * 9;
  const tilt = 0.24;
  const duration = 1640;
  const edge = (t: number, w: number, h: number) => {
    const pad = 125 + (tilt * h) / 2;
    return w + pad - (w + 2 * pad) * (t * 0.44 + smooth(t) * 0.56);
  };
  return {
    phase,
    points(now, _i, px, py, w, h) {
      const gap = px - tilt * (py - h / 2) - edge(clamp((now - start) / duration), w, h);
      // 光带两侧向相反方向折射，经过后只留下新的海浪相位。
      const u = gap / 55;
      const light = Math.exp(-u * u);
      const bend = u * light * 39;
      return { x: px + bend, y: py - bend * tilt, intensity: light * 0.61, phase: phase * smooth((gap + 74) / 148) };
    },
    layer(ctx, now, w, h) {
      const t = clamp((now - start) / duration);
      const px = edge(t, w, h);
      ctx.translate(px, h / 2);
      ctx.transform(1, 0, tilt, 1, 0, 0);
      const light = ctx.createLinearGradient(-110, 0, 130, 0);
      light.addColorStop(0, faint(dark));
      light.addColorStop(0.34, dark ? '#75cfff38' : '#78bcf533');
      light.addColorStop(0.465, dark ? '#d2f6ff70' : '#b9e4ff61');
      light.addColorStop(0.54, dark ? '#a8a0ff41' : '#b5a7ea47');
      light.addColorStop(0.7, dark ? '#ffc6a51a' : '#f2bf811f');
      light.addColorStop(1, faint(dark));
      ctx.fillStyle = light;
      ctx.globalAlpha = 0.63 * smooth(t * 6) * smooth((1 - t) * 6);
      ctx.fillRect(-110, -h / 2, 240, h);
    },
    reveal(im) {
      const rect = im.getBoundingClientRect();
      const w = innerWidth,
        h = innerHeight;
      const width = rect.width + tilt * rect.height + 240;
      const angle = 90 - (Math.atan(tilt) * 180) / Math.PI;
      return revealWithMask(im, start, duration, `linear-gradient(${angle}deg, transparent 39%, black 61%)`, (t) => {
        const mid = edge(t, w, h) + tilt * (rect.top + rect.height / 2 - h / 2) - rect.left;
        return {
          maskSize: `${2 * width}px 100%`,
          maskPosition: `${Math.max(rect.width - 2 * width, mid - width)}px 0px`,
        };
      });
    },
  };
}

function meteors(start: number, dark: boolean): Scene {
  const stars = Array.from({ length: Math.min(64, Math.ceil(innerWidth / 24) + 12) }, (_, i) => ({
    delay: noise(i) * 1020,
    x: noise(i + 150),
    y: noise(i + 312),
    size: noise(i + 701),
    slope: 0.64 + noise(i + 410) * 0.14,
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
        const px = star.x * (w + 240) - travel * star.slope;
        const py = star.y * (h + 260) - 330 + travel;
        const length = (42 + star.size * 108) * Math.sin(Math.PI * t);
        const tx = px + length * star.slope,
          ty = py - length;
        const color = star.gold ? (dark ? '#ffdc99' : '#b47a43') : ink(dark);
        const trail = ctx.createLinearGradient(px, py, tx, ty);
        trail.addColorStop(0, color);
        trail.addColorStop(0.23, `${color}78`);
        trail.addColorStop(1, `${color}00`);
        ctx.strokeStyle = trail;
        ctx.globalAlpha = Math.sin(t * Math.PI) * (0.46 + star.size * 0.48);
        ctx.lineWidth = 0.6 + star.size * 1.15;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(px, py, 0.8 + star.size * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    reveal: (im) =>
      im.animate(
        [
          { opacity: 0, transform: 'scale(1.035) translate(1%, -1.2%)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        {
          duration: 1080,
          delay: Math.max(0, start + 540 - performance.now()),
          fill: 'backwards',
          easing: 'cubic-bezier(.22,.61,.36,1)',
        },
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
        const delay = p.seed * 190 + (p.x + 42) * 3;
        const enter = smooth((ms - 100 - delay) / 725);
        const leave = smooth((ms - 2540 - delay) / 840);
        const visible = enter - leave;
        if (visible <= 0.001) continue;
        const drift = Math.sin(visible * Math.PI) * (p.seed - 0.5) * unit * 7;
        const x = w / 2 + p.x * unit + drift + (p.seed - 0.5) * (1 - visible) * w * 0.7;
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
      return water(start, x, y);
    case 'scan':
      return scan(start, dark);
    case 'meteors':
      return meteors(start, dark);
    case 'secret':
      return secret(start, dark);
  }
}
