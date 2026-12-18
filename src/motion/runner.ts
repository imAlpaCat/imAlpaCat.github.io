import { bitmap, pile, type Sprite, spritesTouch } from './dots';
import { $, bus, cssVar, mqReduce, onReduceMotionChange, onThemeChange, root } from './env';
import { loop } from './loop';

/** 格言上的一个点：hx/hy 是在字上的原位，sx/sy 是吹散或飘回的起点 */
interface WordDot {
  hx: number;
  hy: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  vx: number;
  vy: number;
  a: number;
  r: number;
}
interface Obstacle {
  x: number;
  s: Sprite;
  lift: number;
  bird?: boolean;
}
interface Cloud {
  far: boolean;
  x: number;
  y: number;
  z: number;
  c: { dots: number[][]; w: number };
}
interface Star {
  x: number;
  y: number;
  r: number;
  ph: number;
  on: number;
}
interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}

export interface RunnerMessages {
  start: string;
  milestone: (score: number) => string;
  gameOver: (score: number, best: number) => string;
}

export function initRunner(messages?: RunnerMessages) {
  const msg: RunnerMessages = messages ?? {
    start: '游戏开始',
    milestone: (s) => `已达 ${s} 分`,
    gameOver: (s, b) => `游戏结束，得分 ${s}，最高 ${b}。按空格键重新开始。`,
  };
  /* ---------- 页尾：格言和小恐龙 ----------
   平时：正中是用点拼成的格言 Per aspera ad astra 和一行中文，地平线上站着一只点阵小恐龙，隔几秒眨眼；
   鼠标划过，字上的点被拨开，小恐龙微微蹲下、像在等你。
   点一下（或 Tab 选中后按空格）：格言像被风吹走一样往左飘散、淡进背景，地面由慢到快流动起来，小恐龙蹬地开跑。
   跑：空格 / ↑ / 点击跳（按得短跳得低），↓ 趴下躲翼龙；落地扬起一点尘土，每满 100 分右上角的分数闪几下。
   撞上：画面轻轻一震，小恐龙变成叉眼，中间浮出一个点阵的重来箭头；6 秒没人理，散开的点从左边飘回来重新拼成格言。
   碰撞按“点”判断（两只点真的碰上才算），不会出现看着没碰却死了的情况。全程不出现提示文字。 */
  {
    const lost = document.body.dataset.page === 'missing';
    const cv = $<HTMLCanvasElement>('#runner'),
      g = cv.getContext('2d')!,
      motto = cv.dataset.motto || 'Per aspera ad astra',
      live = document.getElementById('runner-live'),
      announce = (msg: string) => {
        if (live) live.textContent = msg;
      },
      TAU = Math.PI * 2,
      P = 3,
      DR = P * 0.4,
      X0 = 28,
      JV = 760,
      G = 2700,
      AIR = (2 * JV) / G;
    const bm = bitmap;
    const question = bm(['.###.', '#...#', '...#.', '..#..', '.....', '..#..']);
    const HEAD = [
      '..........#####.',
      '.........##.####',
      '.........#######',
      '.........#######',
      '.........###....',
      '.........######.',
      '#.......####....',
      '#......#####....',
      '##....#######...',
      '###..#######.#..',
      '############....',
      '.##########.....',
      '..########......',
      '...######.......',
    ];
    const SPR = {
      // 小恐龙：16 宽、16 高，眼睛是挖空的一格；全部是自己画的点阵
      runA: bm([...HEAD, '....##..#.......', '....#...##......']),
      runB: bm([...HEAD, '....#..##.......', '....##..........']),
      stand: bm([...HEAD, '....##.##.......', '....#...#.......']),
      blink: bm([HEAD[0], '.........#######', ...HEAD.slice(2), '....##.##.......', '....#...#.......']),
      jump: bm([...HEAD, '....##.##.......', '....#....#......']),
      dead: bm([
        '..........#####.',
        '.........#.#.###',
        '.........##.####',
        '.........#.#.###',
        '.........#######',
        '.........##.....',
        '#.......#######.',
        '#......#####....',
        '##....#######...',
        '###..#######.#..',
        '############....',
        '.##########.....',
        '..########......',
        '...######.......',
        '....##.##.......',
        '....#...#.......',
      ]),
      duckA: bm([
        '..............#####..',
        '#............##.####.',
        '##..##############...',
        '.#################...',
        '..###########..###...',
        '...#########.........',
        '...##..#.............',
        '...#...##............',
      ]),
      duckB: bm([
        '..............#####..',
        '#............##.####.',
        '##..##############...',
        '.#################...',
        '..###########..###...',
        '...#########.........',
        '...#..##.............',
        '...##................',
      ]),
    };
    const CAC_S = [
      '...#...',
      '..###..',
      '..###.#',
      '#.###.#',
      '#.###.#',
      '#.#####',
      '#.###..',
      '#####..',
      '..###..',
      '..###..',
      '..###..',
    ];
    const CAC_T = [
      '....#....',
      '...###...',
      '...###...',
      '...###..#',
      '#..###..#',
      '#..###..#',
      '#..###.##',
      '#..#####.',
      '##.###...',
      '.#####...',
      '...###...',
      '...###...',
      '...###...',
      '...###...',
      '...###...',
    ];
    const CAC_M = ['...#...', '..###..', '..###.#', '#.#####', '#.###..', '#####..', '..###..', '..###..', '..###..'];
    // 仙人掌：主干三点宽、顶端收圆，手臂先横出再向上；从小到大排列，分数低时只出前两种
    const CACTI = [
      pile(CAC_S),
      pile(CAC_M, CAC_S),
      pile(CAC_T),
      pile(CAC_S, CAC_M),
      pile(CAC_T, CAC_S),
      pile(CAC_S, CAC_T, CAC_M),
    ].map(bm);
    // 翼龙：朝左飞，两帧等高（翅膀上扬 / 下压），身体位置不变
    const BIRD = [
      bm([
        '.......#....',
        '.......##...',
        '..#....###..',
        '.##....####.',
        '############',
        '.....#######',
        '......####..',
        '............',
        '............',
        '............',
      ]),
      bm([
        '............',
        '............',
        '..#.........',
        '.##.........',
        '############',
        '.....#######',
        '......####..',
        '......###...',
        '......##....',
        '......#.....',
      ]),
    ];
    // 云：只画轮廓的点，底边平直；两种大小
    // 云：半调网点（和背景海浪、格言同一种语言——点的大小表示浓淡）。
    // 先用 3–4 团横向拉长的高斯“雾团”叠出一片浓度场，底部比顶部收得快（积云底平、顶蓬松），再按 4px 网格取点：越浓的地方点越大，太淡的不画。
    // far=true 是远处那一层：网格更密、点更小，配合更慢的移动和更淡的颜色，做出空气透视的远近感。
    function makeCloud(far: boolean) {
      const k = far ? 0.95 : 1.35,
        G = 4 * k,
        n = 3 + Math.floor(Math.random() * 2),
        blobs = [];
      let x = 0;
      for (let i = 0; i < n; i++) {
        const mid = i > 0 && i < n - 1,
          sx = (mid ? 15 : 10) * k * (0.8 + Math.random() * 0.45),
          sy = (mid ? 10 : 6.5) * k * (0.8 + Math.random() * 0.4);
        x += i ? sx * 1.25 : sx * 1.6;
        blobs.push([x, -sy * (mid ? 0.75 : 0.35), sx, sy]);
      }
      const w = x + blobs[n - 1][2] * 1.8,
        top = -34 * k,
        bot = 6 * k,
        field = [];
      let dmax = 0;
      for (let y = top; y <= bot; y += G)
        for (let xx = 0; xx <= w; xx += G) {
          let d = 0;
          for (const [bx, by, sx, sy] of blobs)
            d += Math.exp(-((xx - bx) ** 2 / (2 * sx * sx) + (y - by) ** 2 / (2 * sy * sy)));
          d /= 1 + Math.exp((y - 1.5 * k) / (1.4 * k)); /* 底部快速收掉，底边是平的 */
          field.push([xx, y, d]);
          dmax = Math.max(dmax, d);
        }
      const R = G * 0.46,
        dots = [];
      for (const [xx, y, d] of field) {
        const v = (d / dmax - 0.22) / 0.78;
        if (v > 0.04) dots.push([xx, y, R * v ** 0.75]);
      } /* 越浓点越大，边缘的点渐渐变小直到消失 */
      return { dots, w };
    }
    const DIGIT_ROWS: Record<string, string[]> = {
      0: ['###', '#.#', '#.#', '#.#', '###'],
      1: ['.#.', '##.', '.#.', '.#.', '###'],
      2: ['###', '..#', '###', '#..', '###'],
      3: ['###', '..#', '.##', '..#', '###'],
      4: ['#.#', '#.#', '###', '..#', '..#'],
      5: ['###', '#..', '###', '..#', '###'],
      6: ['###', '#..', '###', '#.#', '###'],
      7: ['###', '..#', '.#.', '.#.', '.#.'],
      8: ['###', '#.#', '###', '#.#', '###'],
      9: ['###', '#.#', '###', '..#', '###'],
    };
    const DIGIT: Record<string, Sprite> = {};
    for (const k in DIGIT_ROWS) DIGIT[k] = bm(DIGIT_ROWS[k]);
    const fine = matchMedia('(pointer:fine)'),
      still = () => mqReduce.matches;
    const hash = (i: number) => (Math.imul(i | 0, 2654435761) >>> 0) % 97; // 地面的起伏和小石子按位置算出来，跑多远都不重复存储
    const ease = (t: number) => 1 - (1 - t) ** 3;

    let W = 0,
      H = 0,
      GY = 0,
      MY = 0,
      FS = 0,
      words: WordDot[] = [];
    // 格言：画到离屏画布上，按 3px 网格统计每格被笔画覆盖了多少，覆盖越多点越大——笔画边缘因此是圆润的，不是锯齿
    function sampleWords() {
      FS = Math.round(Math.min(56, W / 11));
      MY = Math.round(H * 0.38);
      const oc = document.createElement('canvas'),
        ox = oc.getContext('2d', { willReadFrequently: true })!;
      oc.width = W;
      oc.height = H;
      ox.font = `400 ${FS}px ${getComputedStyle(root).getPropertyValue('--sans')}`;
      if ('letterSpacing' in ox) ox.letterSpacing = `${-FS * 0.03}px`;
      ox.textAlign = 'center';
      ox.textBaseline = 'middle';
      ox.fillText(motto, W / 2, MY);
      const d = ox.getImageData(0, 0, W, H).data,
        o = [];
      for (let y = 0; y + P <= H; y += P)
        for (let x = 0; x + P <= W; x += P) {
          let s = 0;
          for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) s += d[((y + j) * W + x + i) * 4 + 3];
          const cov = s / (P * P * 255);
          if (cov > 0.14) {
            const cx = x + P / 2,
              cy = y + P / 2;
            o.push({
              hx: cx,
              hy: cy,
              x: cx,
              y: cy,
              sx: cx,
              sy: cy,
              vx: 0,
              vy: 0,
              a: 1,
              r: DR * Math.min(1, 0.4 + 0.7 * Math.sqrt(cov)),
            });
          }
        }
      return o;
    }
    const dpr = () => Math.min(devicePixelRatio || 1, 2);
    function size() {
      const k = dpr(),
        b = cv.getBoundingClientRect();
      W = Math.round(b.width);
      H = Math.round(b.height);
      if (!W) return;
      cv.width = W * k;
      cv.height = H * k;
      g.setTransform(k, 0, 0, k, 0, 0);
      GY = H - 14;
      MY = H * 0.38;
      words = lost ? [] : sampleWords();
      if (state !== 'text') for (const p of words) p.a = 0;
    }
    let C = { wave: '', mark: '', faint: '', muted: '', accent: '', bg: '' };
    const readC = () => {
      C = {
        wave: cssVar('wave'),
        mark: cssVar('mark'),
        faint: cssVar('faint'),
        muted: cssVar('muted'),
        accent: cssVar('accent'),
        bg: cssVar('bg'),
      };
    };
    const alpha = (c: string, a: number) => {
      const m = c.match(/[\d.]+/g)!;
      return `rgba(${m[0]},${m[1]},${m[2]},${a})`;
    };

    let state = 'text',
      since = 0,
      lastIn = 0,
      hgt = 0,
      vh = 0,
      held = false,
      duck = false,
      speed = 0,
      dist = 0,
      score = 0,
      lvl = 0,
      flashT = -9e3,
      fade = 1,
      nextGap = 0,
      best = 0;
    let hopped = false,
      bestAtStart = 0,
      stars: Star[] = [],
      obs: Obstacle[] = [],
      clouds: Cloud[] = [],
      dust: Dust[] = [],
      mx = -1e4,
      my = -1e4,
      hov = 0,
      blinkAt = 0,
      landT = -9e3,
      dustT = 0;
    try {
      best = Number(localStorage.getItem('dino-best')) || 0;
    } catch {
      /* 存储不可用就不记最高分 */
    }

    function begin(now: number) {
      state = 'intro';
      since = now;
      lastIn = now;
      hopped = false;
      for (const p of words) {
        p.sx = p.x;
        p.sy = p.y;
        p.vx = -(90 + Math.random() * 260) * (0.6 + (p.hx / W) * 0.8);
        p.vy = (Math.random() - 0.62) * 110;
      }
    } // 往左吹散：越靠右飘得越远
    function run(now: number) {
      state = 'run';
      since = now;
      dist = 0;
      score = 0;
      lvl = 0;
      obs = [];
      dust = [];
      nextGap = W * 0.35;
      fade = 1;
      bestAtStart = best;
      announce(msg.start);
      clouds = [0, 1, 2, 3].map((i) => {
        const far = i < 2;
        return {
          far,
          x: W * (far ? 0.15 + i * 0.5 : 0.35 + (i - 2) * 0.45) + Math.random() * 80,
          y: far ? 44 + Math.random() * 12 : 74 + Math.random() * 14,
          z: far ? 0.035 : 0.08 + Math.random() * 0.03,
          c: makeCloud(far),
        };
      });
      // 星星：分数越高天上越多（ad astra），越往上越密；跑起来只缓缓移动
      stars = Array.from({ length: Math.round(W / 34) }, () => ({
        x: Math.random() * W,
        y: 10 + Math.random() ** 1.5 * (GY - 90),
        r: 0.75 + Math.random() * 0.5,
        ph: Math.random() * TAU,
        on: Math.random(),
      }));
    }
    function gather(now: number) {
      state = 'gather';
      since = now;
      for (const p of words) {
        p.sx = p.hx - (80 + Math.random() * 240);
        p.sy = p.hy + (Math.random() - 0.5) * 70;
        p.a = 0;
      }
    }
    function press() {
      const now = performance.now();
      lastIn = now;
      held = true;
      if (state === 'text' || state === 'gather') {
        begin(now);
        if (still()) {
          speed = 380;
          run(now);
        }
      } else if (state === 'run' || state === 'intro') {
        if (hgt === 0 && !duck && now - since > 140) vh = JV;
      } else if (state === 'dead' && now - since > 450) {
        speed = 380;
        run(now);
      }
      kick();
    }
    const release = () => {
      held = false;
    };

    const sprite = (now: number) => {
      if (state === 'dead' || (state === 'gather' && fade > 0)) return SPR.dead;
      if (state === 'run' && duck && hgt === 0) return Math.floor(dist / 24) % 2 ? SPR.duckA : SPR.duckB;
      if (hgt > 0) return SPR.jump;
      if (state === 'run' || (state === 'intro' && now - since > 140))
        return Math.floor(dist / 24) % 2 ? SPR.runA : SPR.runB;
      if (now > blinkAt + 150) blinkAt = now + 2400 + Math.random() * 3200;
      return now > blinkAt && !still() ? SPR.blink : SPR.stand;
    };
    // 碰撞：先看外框有没有重叠，重叠了再逐点比，两只点的中心距离小于一个点距才算撞上
    function collide(s: Sprite, now: number) {
      const base = GY - P;
      return obs.some((o) =>
        spritesTouch(s, X0, base - hgt, o.bird ? BIRD[Math.floor(now / 200) % 2] : o.s, o.x, base - o.lift, P),
      );
    }

    function update(dt: number, now: number) {
      if (state === 'dead' && now - lastIn > 6000) gather(now); // 先切状态，再算这一帧的时间
      const el = (now - since) / 1000,
        wasAir = hgt > 0;
      if (state === 'intro') {
        speed = 380 * ease(Math.min(1, el / 0.9));
        dist += speed * dt;
        if (el >= 0.9) run(now);
      }
      if (state === 'intro' && el > 0.14 && !hopped) {
        hopped = true;
        if (!still()) vh = JV * 0.55;
      } // 蹬地起跑：先蹲一下再小跳
      if (state === 'run') {
        speed = Math.min(840, speed + 8 * dt);
        dist += speed * dt;
        score = Math.floor(dist / 36);
        if (Math.floor(score / 100) > lvl) {
          lvl = Math.floor(score / 100);
          flashT = now;
          announce(msg.milestone(lvl * 100));
        }
        for (const o of obs) o.x -= speed * dt * (o.bird ? 1.12 : 1);
        obs = obs.filter((o) => o.x > -80);
        const lastX = obs.length ? obs[obs.length - 1].x + obs[obs.length - 1].s.w * P : -1e9;
        if (lastX < W - nextGap) {
          if (score > 300 && Math.random() < 0.28) {
            const lifts = fine.matches ? [4, 34, 66] : [4, 66];
            obs.push({ x: W + 10, bird: true, s: BIRD[0], lift: lifts[Math.floor(Math.random() * lifts.length)] });
          } else
            obs.push({ x: W + 10, s: CACTI[Math.floor(Math.random() * (score < 160 ? 3 : CACTI.length))], lift: 0 });
          nextGap = speed * AIR * 1.1 + 90 + Math.random() * speed * 0.75;
        } // 保证两组障碍之间至少能完整跳一次
        if (collide(sprite(now), now)) {
          state = 'dead';
          since = lastIn = now;
          if (score > best) {
            best = score;
            bus.expression('record', 2400);
            try {
              localStorage.setItem('dino-best', String(best));
            } catch {
              /* 同上 */
            }
          }
          announce(msg.gameOver(score, best));
        }
      }
      for (const c of clouds) {
        if (state === 'run' || state === 'intro') c.x -= speed * c.z * dt;
        if (c.x < -c.c.w - 10) {
          c.x = W + 40 + Math.random() * W * 0.5;
          c.y = c.far ? 44 + Math.random() * 12 : 74 + Math.random() * 14;
          c.c = makeCloud(c.far);
        }
      }
      for (const st of stars)
        if (state === 'run') {
          st.x -= speed * 0.015 * dt;
          if (st.x < -4) st.x += W + 8;
        }
      if (state === 'run' || state === 'intro') {
        vh -= G * (duck && hgt > 0 ? 3 : 1) * dt;
        if (!held && vh > 320 && state === 'run') vh = 320;
        hgt = Math.max(0, hgt + vh * dt);
        if (hgt === 0) vh = 0;
        if (wasAir && hgt === 0 && !still()) {
          landT = now;
          for (let i = 0; i < 5; i++)
            dust.push({
              x: X0 + (4 + Math.random() * 7) * P,
              y: GY - P,
              vx: -speed * 0.25 - Math.random() * 90,
              vy: -30 - Math.random() * 60,
              t: 0,
            });
        }
        dustT -= dt;
        if (state === 'run' && hgt === 0 && dustT < 0 && !still()) {
          dustT = 0.11;
          dust.push({
            x: X0 + 4 * P,
            y: GY - P,
            vx: -speed * 0.4 - Math.random() * 40,
            vy: -10 - Math.random() * 30,
            t: 0,
          });
        }
      }
      for (const d of dust) {
        d.t += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 160 * dt;
      }
      dust = dust.filter((d) => d.t < 0.5);
      if (state === 'gather') {
        fade = Math.max(0, 1 - el / 0.6);
        if (!fade) obs = [];
        speed = 0;
        if (el > 1.9) {
          state = 'text';
          for (const p of words) {
            p.x = p.hx;
            p.y = p.hy;
            p.vx = p.vy = 0;
            p.a = 1;
          }
        }
      }
      // 格言的点：吹散和飘回都按时间算（掉帧也不会拖慢）；平时用弹簧跟着目标点，鼠标附近的被拨开
      for (const p of words) {
        if (state === 'intro' || state === 'run' || state === 'dead') {
          if (p.a > 0) {
            const t = (now - since) / 1000 + (state === 'intro' ? 0 : 1),
              e = (1 - Math.exp(-1.6 * t)) / 1.6;
            p.x = p.sx + p.vx * e;
            p.y = p.sy + p.vy * e - 10 * t * t;
            p.a = Math.max(0, 1 - t / 0.85);
          }
          continue;
        }
        if (state === 'gather') {
          const t = Math.max(0, Math.min(1, (el - 0.35 - (p.hx / W) * 0.55) / 0.9)),
            e = ease(t);
          p.x = p.sx + (p.hx - p.sx) * e;
          p.y = p.sy + (p.hy - p.sy) * e;
          p.a = e;
          continue;
        }
        let tx = p.hx,
          ty = p.hy;
        const dx = p.hx - mx,
          dy = p.hy - my,
          d2 = dx * dx + dy * dy;
        if (d2 < 3600) {
          const d = Math.sqrt(d2) || 1,
            f = (1 - d / 60) ** 2 * 12;
          tx += (dx / d) * f;
          ty += (dy / d) * f;
        }
        if (still()) {
          p.x = tx;
          p.y = ty;
          continue;
        }
        p.vx += ((tx - p.x) * 120 - p.vx * 14) * dt;
        p.vy += ((ty - p.y) * 120 - p.vy * 14) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      hov += ((state === 'text' && mx > -1e3 ? 1 : 0) - hov) * Math.min(1, dt * 10);
    }

    const dot = (x: number, y: number, r = DR) => {
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    };
    // 画一个点阵图；sq 是落地时的压扁量（以脚底为基准，纵向压、横向略撑开）
    const spr = (s: Sprite, x: number, bottom: number, sq = 0, r = DR) => {
      for (const [c, q] of s.pts) {
        const dy = (s.h - q - 0.5) * P * (1 - sq),
          dx = (c + 0.5 - s.w / 2) * P * (1 + sq * 0.5) + (s.w * P) / 2;
        dot(x + dx, bottom - dy, r);
      }
    };
    const num = (n: number, xRight: number, y: number) => {
      const t = String(n).padStart(5, '0');
      let x = xRight - t.length * 12;
      for (const ch of t) {
        for (const [c, q] of DIGIT[ch].pts) dot(x + c * 3, y + q * 3, DR * 0.62);
        x += 12;
      }
    };

    function draw(now: number) {
      g.setTransform(dpr(), 0, 0, dpr(), 0, 0);
      g.clearRect(0, 0, W, H);
      const t = now / 1000,
        base = GY - P,
        el = (now - since) / 1000,
        playing = state === 'run' || state === 'dead' || state === 'intro';
      if (state === 'dead' && el < 0.28 && !still()) g.translate(Math.sin(el * 70) * 3 * (1 - el / 0.28), 0); // 撞上时轻轻一震
      const cA =
        state === 'gather' ? fade : playing ? Math.min(1, (now - since) / 600 + (state === 'intro' ? 0 : 1)) : 0;
      // 天空底色：一个以地平线中点为圆心的扁椭圆，从中间的实底色向四周平滑淡到全透明，盖住背景的点阵波浪又看不出边界。
      // 注意渐变两端都用“底色 + 透明度”，不能用 transparent（那是透明的黑，渐变中间会发灰，之前两侧的灰杠就是这么来的）。
      if (cA > 0) {
        g.save();
        g.translate(W / 2, GY);
        g.scale(W * 0.56, GY * 1.05);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, alpha(C.bg, 1));
        gr.addColorStop(0.62, alpha(C.bg, 0.96));
        gr.addColorStop(0.82, alpha(C.bg, 0.6));
        gr.addColorStop(1, alpha(C.bg, 0));
        g.globalAlpha = cA;
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, 1, Math.PI, TAU);
        g.fill();
        g.restore();
        g.globalAlpha = 1;
      }
      // 地平线：每 6px 一个点，按世界坐标算，个别点微微隆起，偶尔有一两颗小石子
      g.fillStyle = C.faint;
      g.globalAlpha = 0.5;
      g.beginPath();
      const step = 2 * P,
        i0 = Math.floor(dist / step);
      for (let i = i0; ; i++) {
        const x = i * step - dist + P;
        if (x > W + P) break;
        const h = hash(i);
        dot(x, GY - (h < 6 ? 1.2 : 0), DR * 0.72);
        if (h > 90) dot(x + P, GY + P * 1.2, DR * 0.5);
        else if (h > 86) dot(x, GY + P * 2.2, DR * 0.45);
      }
      g.fill();
      g.globalAlpha = 1;
      // 云：背景点的颜色，跑起来才出现，比地面流得慢（远近层次）
      // 星星：300 分开始一颗颗亮起来，800 分时满天；各自明灭
      const sA = cA * Math.max(0, Math.min(1, (score - 200) / 300));
      if (sA > 0) {
        g.fillStyle = C.mark;
        for (const st of stars) {
          if (st.on > sA) continue;
          const tw = 0.5 + 0.5 * Math.sin(t * 1.6 + st.ph),
            a = Math.min(1, (sA - st.on) * 5);
          g.globalAlpha = a * (0.5 + 0.4 * tw);
          g.beginPath();
          dot(st.x, st.y, 1.5 * st.r); // 星心
          const arm = (3 + 2 * tw) * st.r;
          g.globalAlpha = a * (0.25 + 0.45 * tw);
          for (const [u, v] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ])
            dot(st.x + u * arm, st.y + v * arm, 0.9 * st.r); // 十字四角，随明灭伸缩
          g.fill();
        }
        g.globalAlpha = 1;
      }
      if (cA > 0 && clouds.length) {
        g.fillStyle = C.faint;
        for (const c of clouds) {
          g.globalAlpha = cA * (c.far ? 0.3 : 0.5);
          g.beginPath();
          for (const [x, y, r] of c.c.dots) {
            const X = c.x + x,
              Y = c.y + y;
            g.moveTo(X + r, Y);
            g.arc(X, Y, r, 0, TAU);
          }
          g.fill();
        }
        g.globalAlpha = 1;
      }
      // 格言：点按透明度分四档一起画
      g.fillStyle = C.mark;
      for (let b = 1; b <= 4; b++) {
        const lo = (b - 1) / 4,
          hi = b / 4;
        g.globalAlpha = hi * 0.92;
        g.beginPath();
        for (const p of words) if (p.a > lo && p.a <= hi) dot(p.x, p.y, p.r);
        g.fill();
      }
      g.globalAlpha = 1;
      // 尘土
      if (dust.length) {
        g.fillStyle = C.faint;
        for (const d of dust) {
          g.globalAlpha = 0.6 * (1 - d.t / 0.5);
          g.beginPath();
          dot(d.x, d.y, DR * 0.6);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      // 障碍
      if (obs.length) {
        g.fillStyle = C.mark;
        g.globalAlpha = fade;
        g.beginPath();
        for (const o of obs) spr(o.bird ? BIRD[Math.floor(now / 200) % 2] : o.s, o.x, base - o.lift);
        g.fill();
        g.globalAlpha = 1;
      }
      // 小恐龙：落地压扁一下；平时鼠标在上面时微微蹲着
      const s = sprite(now),
        lt = (now - landT) / 1000,
        sq = still()
          ? 0
          : lt < 0.12
            ? 0.12 * (1 - lt / 0.12)
            : state === 'text'
              ? hov * 0.05
              : state === 'intro' && el < 0.14
                ? 0.1 * Math.sin((el / 0.14) * Math.PI)
                : 0;
      g.fillStyle = C.mark;
      g.beginPath();
      if (lost && state === 'text') {
        const phase = still() ? 1 : t % 10;
        const left = phase >= 5;
        const u = Math.min(1, (phase % 5) / 3.5);
        const walk = u < 1 && !still();
        const center = W / 2 + (left ? 1 - 2 * u : 2 * u - 1) * Math.min(W * 0.26, 126);
        g.save();
        g.translate(still() ? W / 2 : center, base);
        g.scale(left ? -1 : 1, 1);
        spr(walk ? (Math.floor(t * 7) % 2 ? SPR.runA : SPR.runB) : SPR.stand, -24, 0);
        g.restore();
        if (!walk) {
          g.fill();
          g.beginPath();
          g.fillStyle = C.accent;
          spr(question, (still() ? W / 2 : center) + (left ? -22 : 8), base - 66);
        }
      } else spr(s, X0, base - hgt, sq);
      g.fill();
      // 分数：右上角点阵数字，左边淡的是最高分；每满 100 分闪三下
      if (state === 'run' || state === 'dead') {
        const blink = now - flashT < 900 && Math.floor((now - flashT) / 150) % 2;
        g.fillStyle = C.faint;
        if (best) {
          g.globalAlpha = 0.55;
          g.beginPath();
          num(best, W - 76, 10);
          g.fill();
        }
        g.globalAlpha = 1;
        if (!blink) {
          g.fillStyle = bestAtStart && score > bestAtStart ? C.accent : C.faint;
          g.beginPath();
          num(score, W - 6, 10);
          g.fill();
        }
      }
      // 撞上了：格言的位置浮出一个点阵的重来箭头（一圈点 + 箭头），淡入后保持静止
      if (state === 'dead' || (state === 'gather' && fade > 0)) {
        const a = state === 'gather' ? fade : Math.min(1, Math.max(0, (el - 0.35) / 0.3));
        if (a > 0) {
          const cx = W / 2,
            cy = MY,
            r = 12,
            n = 13;
          g.fillStyle = C.mark;
          g.globalAlpha = a;
          g.beginPath();
          for (let i = 0; i < n; i++) {
            const an = -Math.PI * 0.35 + (i / (n - 1)) * TAU * 0.8;
            dot(cx + Math.cos(an) * r, cy + Math.sin(an) * r, 1.3);
          }
          const an = -Math.PI * 0.35,
            hx = cx + Math.cos(an) * r,
            hy = cy + Math.sin(an) * r;
          for (const [u, v] of [
            [-4, -1],
            [-1, -4],
            [-2.5, -2.5],
          ])
            dot(hx + u, hy + v, 1.3);
          g.fill();
          g.globalAlpha = 1;
        }
      }
    }

    let visible = false; // 页尾不在屏幕上时不画
    const wake = loop((now, dt) => {
      if (!visible) return false;
      update(dt, now);
      draw(now);
      return !(still() && state === 'text');
    });
    const kick = () => {
      if (visible) wake();
    };
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      kick();
    }).observe(cv);
    bus.startRunner = () => {
      cv.scrollIntoView({ block: 'center', behavior: 'instant' });
      cv.focus({ preventScroll: true });
      press();
      release();
    };
    bus.resetRunner = () => {
      state = 'text';
      hgt = vh = dist = 0;
      held = duck = false;
      size();
      kick();
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      press();
    });
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
    cv.addEventListener('pointermove', (e) => {
      const b = cv.getBoundingClientRect();
      mx = e.clientX - b.left;
      my = e.clientY - b.top;
      kick();
    });
    cv.addEventListener('pointerleave', () => {
      mx = my = -1e4;
    });
    // 键盘：游戏开着（或画布被 Tab 选中）时才接管空格和方向键，平时空格照常翻页
    addEventListener('keydown', (e) => {
      const active = state === 'run' || state === 'dead' || state === 'intro',
        mine = document.activeElement === cv || (visible && active);
      if (!mine || (e.target as Element).closest?.('input,textarea')) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || (e.code === 'Enter' && document.activeElement === cv)) {
        e.preventDefault();
        if (!e.repeat) press();
      } else if (e.code === 'ArrowDown' && (state === 'run' || state === 'intro')) {
        e.preventDefault();
        duck = true;
      }
    });
    addEventListener('keyup', (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') release();
      if (e.code === 'ArrowDown') duck = false;
    });
    addEventListener('blur', () => {
      held = false;
      duck = false;
    });
    onThemeChange(() => {
      readC();
      kick();
    });
    onReduceMotionChange(kick);
    let rt: ReturnType<typeof setTimeout> | undefined;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        size();
        kick();
      }, 150);
    });
    readC();
    size();
    document.fonts.ready.then(() => {
      size();
      kick();
    });
  }
}
