import { $, bus, mqDark, mqReduce, root } from './env';
import { loop } from './loop';

export function initMark() {
  /* ---------- 左上角标志：>_< ----------
   打开页面时先是一个闪着光标的命令行提示符 >_，1.6 秒后右边"敲"出一个 <，变成颜文字 >_<。
   平时隔几秒眨一下眼；悬停 ^ω^；点一下 >ω<（并从这里往背景荡一圈涟漪），连着戳会变 >﹏< → QAQ → T_T；
   滚得太快 @_@；关灯（切到深色）-w-，开灯 owo；一分钟没动 -_- 睡着，睡着时一动 ooo 被吓醒。
   左眼、嘴、右眼各由同一批点组成，所有字形都对齐在同一张固定间距的点阵格子上；换表情时点按先后顺序流到新字形，带一点弹性。 */
  {
    const mc = $<HTMLCanvasElement>('#mark'),
      mx = mc.getContext('2d')!,
      CW = 56,
      CH = 44,
      TAU = Math.PI * 2,
      clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const dpr = Math.min(devicePixelRatio || 1, 2);
    mc.width = CW * dpr;
    mc.height = CH * dpr;
    mx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const GAP = 1 / 8; // 点阵的点距（单位坐标）
    let K = 0; // 每个部件的点数，取所有字形里最多的；点不够的字形在已有格点上重复（静止时重叠，流动时分开）
    /* 字形是手画的点阵（像像素字体），每个都按 44px 的小尺寸设计：用字体取样的话，小字号的 @、ω 会糊成一团
   眼睛 5×5 左右，嘴只有 1–2 行高，比眼睛小得多，看起来才可爱 */
    const BITMAPS: Record<string, string[]> = {
      '>': ['##...', '..##.', '....#', '..##.', '##...'],
      '<': ['...##', '.##..', '#....', '.##..', '...##'],
      '^': ['..#..', '.#.#.', '#...#'],
      '-': ['#####'],
      o: ['.###.', '#...#', '#...#', '#...#', '.###.'],
      '@': ['.###.', '#...#', '#.###', '#.##.', '.#...'], // 只有 5 行：转起来半径小，不会超出画布
      Q: ['.###.', '#...#', '#...#', '#.#.#', '.###.', '....#'],
      T: ['#####', '..#..', '..#..', '..#..', '..#..'],
      z: ['###', '.#.', '###'],
      // 嘴
      _: ['###'],
      ω: ['#.#.#', '.#.#.'],
      w: ['#...#', '.#.#.'],
      '﹏': ['.#.#.', '#.#.#'],
      A: ['.#.', '#.#'],
      m: ['##', '##'], // 吓醒时的小圆嘴
    };
    type Pt = [number, number];
    const glyphCache: Record<string, Pt[]> = {};
    function glyph(ch: string): Pt[] {
      if (glyphCache[ch]) return glyphCache[ch];
      const rows = BITMAPS[ch],
        h = rows.length,
        w = rows[0].length,
        cx = w >> 1,
        cy = h >> 1,
        out: Pt[] = [];
      rows.forEach((r, y) => {
        [...r].forEach((c, x) => {
          if (c === '#') out.push([(x - cx) * GAP, (y - cy) * GAP]);
        });
      });
      // 按绕中心的角度排序，两个字形配对的点不会乱穿
      glyphCache[ch] = out.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
      return glyphCache[ch];
    }
    const glyphOf = (ch: string) => glyph(ch),
      spread = (g: Pt[]) => Array.from({ length: K }, (_, i) => g[Math.floor((i * g.length) / K)]);
    // 表情：左眼、嘴、右眼；null 表示这个部件收在光标右边、隐藏（开场时右眼还没敲出来）
    const FACES: Record<string, (string | null)[]> = {
      prompt: ['>', '_', null],
      idle: ['>', '_', '<'],
      blink: ['-', '_', '-'],
      happy: ['^', 'ω', '^'],
      dizzy: ['@', '_', '@'],
      sleep: ['-', '_', '-'],
      wake: ['o', 'm', 'o'],
      // 连着戳：第一下 >ω<，第二下 >﹏<，再戳就 QAQ，还戳就 T_T 哭了
      poke0: ['>', 'ω', '<'],
      poke1: ['>', '﹏', '<'],
      poke2: ['Q', 'A', 'Q'],
      poke3: ['T', '_', 'T'],
      // 关灯（切到深色）先犯困 -w-，开灯（切到浅色）睁大眼 owo
      lightsOff: ['-', 'w', '-'],
      lightsOn: ['o', 'w', 'o'],
    };
    const LAYOUT = [
        [-5 * GAP, -GAP],
        [0, 3 * GAP],
        [5 * GAP, -GAP],
      ],
      HIDE = [2 * GAP, 3 * GAP]; // 眼睛中心相距 10 格，嘴在眼睛下方 // 位置都是整数格，三个部件落在同一张点阵上
    let parts: { cur: number[][]; vel: number[][]; alpha: Float32Array }[] = [],
      face = 'prompt',
      since = 0,
      bootAt = performance.now(),
      lastInput = bootAt,
      pokeT = -1e4,
      pokes = 0,
      scrollT = -1e4,
      wakeT = -1e4,
      themeT = -1e4,
      themeFace = '',
      blinkAt = bootAt + 4000,
      hover = false,
      lookX = 0,
      lookY = 0,
      tx = 0,
      ty = 0;
    let markCol = '#3a3f47',
      mouthCol = '#1d5c96',
      ready = false;
    mc.style.color = 'var(--accent)'; // 画布自己的 color 设成强调色，只为了让浏览器把 light-dark() 解析成具体颜色，嘴用它
    const readMark = () => {
      markCol = getComputedStyle(mc.parentElement!).color;
      mouthCol = getComputedStyle(mc).color;
    };
    function wantFace(now: number) {
      const calm = mqReduce.matches; // 减少动态效果：没有开场的 >_ 提示，也不自己眨眼
      if (!calm && now - bootAt < 1600) return 'prompt';
      if (now - pokeT < 1100) return `poke${Math.min(3, pokes - 1)}`;
      if (now - scrollT < 1100) return 'dizzy';
      if (now - wakeT < 900) return 'wake';
      if (now - themeT < 1400) return themeFace;
      if (hover) return 'happy';
      if (now - lastInput > 60000) return 'sleep'; // 一分钟没人动就睡着
      // 平时隔三五秒眨一下眼（偶尔连眨两下）
      if (now > blinkAt + 150) {
        blinkAt = now + 3000 + Math.random() * 3000;
        if (Math.random() < 0.2) blinkAt = now + 260;
      }
      if (!calm && now > blinkAt) return 'blink';
      return 'idle';
    }
    const touch = (now: number) => {
      if (face === 'sleep') wakeT = now;
      lastInput = now;
      go();
    };
    const targets = (f: string) =>
      FACES[f].map((ch, k) => (ch ? spread(glyphOf(ch)).map(([x, y]) => [LAYOUT[k][0] + x, LAYOUT[k][1] + y]) : null));
    function step(now: number, dt: number, t: number) {
      const f = wantFace(now);
      if (f !== face) {
        face = f;
        since = now;
      }
      const T = targets(face),
        age = (now - since) / 1000,
        // 减少动态效果：点直接落到目标位置，不走弹簧（v1.0 用 1 秒一步积分弹簧，会发散成 NaN，标志画不出来）
        still = mqReduce.matches,
        lk = still ? 1 : Math.min(1, dt * 4);
      // 减少动态效果时眼睛不跟着鼠标转（纯装饰的动作）
      lookX += ((still ? 0 : tx) - lookX) * lk;
      lookY += ((still ? 0 : ty) - lookY) * lk;
      parts.forEach((p, k) => {
        const tg = T[k];
        for (let i = 0; i < K; i++) {
          if (!still && tg && face !== 'blink' && age < (i / K) * 0.18) continue; // 眨眼要快，不错开 // 每个点晚一点点出发，像一股流过去
          let [x, y] = tg ? tg[i] : HIDE;
          if (face === 'dizzy' && k !== 1) {
            const [cx, cy] = LAYOUT[k],
              a = t * 5 * (k ? 1 : -1),
              dx = x - cx,
              dy = y - cy;
            x = cx + dx * Math.cos(a) - dy * Math.sin(a);
            y = cy + dx * Math.sin(a) + dy * Math.cos(a);
          }
          const c = p.cur[i],
            v = p.vel[i];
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
      let ox = lookX * 0.06,
        oy = lookY * 0.05;
      if (face.startsWith('poke')) {
        const a = (now - since) / 1000;
        ox += Math.sin(a * 48) * 0.05 * Math.max(0, 1 - a * 2.2);
      }
      if (face === 'sleep') oy += Math.sin(t * 1.6) * 0.025;
      const PITCH = 3.1,
        PX = PITCH / GAP,
        UX = (v: number) => CW / 2 + v * PX,
        UY = (v: number) => CH / 2 + v * PX,
        R = PITCH * 0.38; // 点距 3.1px、点半径为点距的 0.38，和右上角的太阳完全一样，两边分量才平衡
      parts.forEach((p, k) => {
        let a = 1;
        if (k === 1 && (face === 'idle' || face === 'prompt' || face === 'blink') && !mqReduce.matches)
          a = Math.sin(t * TAU * 0.9) > -0.2 ? 1 : 0.18; // 嘴就是光标，一闪一闪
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
          const ph = (t * 0.35 + j / 3) % 1,
            sc = 0.45 + 0.35 * ph;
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
    // 嘴在闪、睡着时在起伏，所以一直在画；44px 的小画布很便宜
    const wakeDraw = loop((now, dt) => {
      const t = (now - bootAt) / 1000;
      step(now, dt, t);
      render(now, t);
      return !mqReduce.matches;
    });
    const go = () => {
      if (ready) wakeDraw();
    };
    const mono = mc.parentElement!;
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
    // 脸轻轻朝鼠标看过去
    addEventListener(
      'pointermove',
      (e) => {
        const b = mc.getBoundingClientRect();
        tx = clamp((e.clientX - (b.left + b.width / 2)) / 400, -1, 1);
        ty = clamp((e.clientY - (b.top + b.height / 2)) / 400, -1, 1);
        touch(performance.now());
      },
      { passive: true },
    );
    addEventListener('keydown', () => touch(performance.now()));
    // 一小段时间里滚过的距离超过阈值，就算"转晕了"
    let lastY = scrollY,
      lastS = performance.now(),
      acc = 0;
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
    const onThemeFace = () => {
      const d = root.dataset.theme ? root.dataset.theme === 'dark' : mqDark.matches;
      themeFace = d ? 'lightsOff' : 'lightsOn';
      themeT = performance.now();
      readMark();
      touch(themeT);
    };
    new MutationObserver(onThemeFace).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    mqDark.addEventListener('change', onThemeFace);
    mqReduce.addEventListener('change', go);
    Promise.resolve().then(() => {
      for (const f of Object.values(FACES))
        f.forEach((ch) => {
          if (ch) K = Math.max(K, glyphOf(ch).length);
        });
      parts = [0, 1, 2].map(() => ({
        cur: Array.from({ length: K }, () => [...HIDE]),
        vel: Array.from({ length: K }, () => [0, 0]),
        alpha: new Float32Array(K),
      }));
      bootAt = lastInput = performance.now();
      readMark();
      ready = true;
      go();
    });
  }
}
