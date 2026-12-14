import { $, mqDark, mqReduce, root } from './env';

export function initTotop() {
  /* ---------- 返回顶部：右下角一支点阵箭头，没有外框 ----------
   箭头是一个粗 V 形，下面拖着一条半调尾迹（越往下点越小越淡），像往上飞时留下的轨迹。
   尾迹长度就是阅读进度：读得越多、尾巴越长，也就是“要飞回去的距离”。
   平时略淡，和背景点阵融在一起；每隔几秒有一个光点沿尾迹往上跑进箭头；悬停时变深、尾迹往上流；
   点一下箭头飞走、尾迹被拉长后跟上，页面滚回顶部。 */
  {
    const btn = $('#totop'),
      cv = $<HTMLCanvasElement>('#totop canvas'),
      Wd = 36,
      Hd = 46,
      P = 3.6,
      R = 1.55,
      TAU = Math.PI * 2,
      g = cv.getContext('2d')!;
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
      ],
      TAIL = 7; // 箭头：4 行的 V；尾迹从 V 的缺口（第 2 行）往下最多 7 个点
    const pr = document.createElement('i');
    pr.hidden = true;
    document.body.append(pr);
    const css = (v: string) => {
      pr.style.color = `var(--${v})`;
      return getComputedStyle(pr).color;
    };
    let C = { mark: '' },
      hov = 0,
      hovT = 0,
      fly = -1,
      raf = 0,
      lastProg = -1;
    const readC = () => {
      C = { mark: css('mark') };
    };
    readC();
    const frame = (now: number) => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight,
        prog = max > 0 ? Math.min(1, scrollY / max) : 0,
        on = scrollY > innerHeight * 0.8,
        still = mqReduce.matches;
      btn.classList.toggle('on', on);
      hov += (hovT - hov) * 0.2;
      g.clearRect(0, 0, Wd, Hd);
      let lift = 0,
        fa = 1;
      if (fly > 0) {
        const t = (now - fly) / 700;
        if (t >= 1) fly = -1;
        else {
          lift = -ease(Math.min(1, t / 0.6)) * 34;
          fa = t < 0.6 ? 1 - t / 0.6 : 0;
        }
      }
      const base = 0.62 + 0.38 * hov,
        gp = still ? -9 : 2 + TAIL - (((now / 1000) % 4.5) / 0.9) * (TAIL + 4); // gp：光点所在的行，从尾巴末端往上跑进箭尖
      const shine = (row: number) => Math.max(0, 1 - Math.abs(row - gp) / 1.4);
      g.fillStyle = C.mark;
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
      const n = 2 + prog * (TAIL - 2); // 尾迹长度随阅读进度变化，最后一个点按小数部分淡入
      for (let i = 0; i < TAIL; i++) {
        const vis = Math.min(1, Math.max(0, n - i));
        if (!vis) break;
        const t = i / TAIL,
          row = 2 + i,
          s = shine(row),
          flow = still ? 0 : hov * Math.max(0, Math.sin(i * 0.9 + now / 140)); // 悬停时一波波往上流
        put(
          Wd / 2,
          5 + row * P + lift * (1 - 0.1 * i),
          R * (1 - t * 0.8) * (1 + 0.15 * s + 0.35 * flow),
          (0.86 * (1 - t * 0.55) * base + 0.3 * s) * vis,
        );
      }
      g.globalAlpha = 1;
      if (Math.abs(hovT - hov) > 0.01 || fly > 0 || (!still && btn.classList.contains('on')) || prog !== lastProg) {
        lastProg = prog;
        raf = requestAnimationFrame(frame);
      }
    };
    const ease = (t: number) => 1 - (1 - t) ** 3,
      kick = () => {
        if (!raf) raf = requestAnimationFrame(frame);
      };
    addEventListener('scroll', kick, { passive: true });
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
    new MutationObserver(() => {
      readC();
      kick();
    }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    mqDark.addEventListener('change', () => {
      readC();
      kick();
    });
    kick();
  }
}
