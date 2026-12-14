import { fine, mqReduce, root } from './env';
import { follow, loop } from './loop';

export function initPointer() {
  /* ---------- 指针：iPad 式自适应指针 ----------
   位置、大小每帧在脚本里插值：自由移动时圆点中心就在鼠标位置（不插值，零延迟），
   只有吸附和脱离按钮的那一下才平滑过渡；大小变化以中心为基准，所以不会把圆点“推”偏。 */
  if (fine.matches) {
    const el = document.createElement('div');
    el.className = 'ptr';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    const TARGET = 'a,button,[role=button],summary,label,select',
      SELF = '.ic,.shuffle,.totop',
      TEXT = 'p,li,h1,h2,h3,figcaption,dd,dt,time,small,b';
    let x = 0,
      y = 0,
      cx = 0,
      cy = 0,
      w = 18,
      h = 18,
      r = 9,
      tgt: Element | null = null,
      leftAt = 0,
      shown = false;
    const pick = () => {
      // 鼠标下面是什么：可吸附的小目标 / 正文 / 其他
      const e = document.elementFromPoint(x, y);
      if (!e) return {};
      const t = e.closest(TARGET);
      if (t && !t.closest('#runner')) {
        let rc = t.getBoundingClientRect();
        if (rc.width <= 240 && rc.height <= 64) {
          // 太大的（整行、卡片）不吸附，交给它自己的悬停效果
          for (const q of t.getClientRects())
            if (x >= q.left - 2 && x <= q.right + 2 && y >= q.top - 2 && y <= q.bottom + 2) {
              rc = q;
              break;
            } // 折行的链接只框住鼠标所在那一行
          return { t, rc };
        }
        return {};
      }
      if (e.closest(TEXT)) return { fs: parseFloat(getComputedStyle(e).fontSize) };
      return {};
    };
    const frame = (_: number, step: number) => {
      const k = mqReduce.matches ? 1 : follow(0.3, step),
        s = pick(),
        cls = el.classList;
      let tx = x,
        ty = y,
        tw = 18,
        th = 18,
        tr = 9;
      if (s.t) {
        const q = s.rc,
          px = q.width < 48 ? 6 : 8,
          py = q.height < 28 ? 4 : 2,
          cs = getComputedStyle(s.t);
        tw = q.width + px * 2;
        th = q.height + py * 2;
        tr = Math.min(th / 2, (parseFloat(cs.borderTopLeftRadius) || 4) + px / 2);
        tx = q.left + q.width / 2 + (x - (q.left + q.width / 2)) * 0.12;
        ty = q.top + q.height / 2 + (y - (q.top + q.height / 2)) * 0.12; // 随鼠标轻微偏移
      } else if (s.fs) {
        tw = 2;
        th = Math.round(s.fs * 1.3);
        tr = 1;
      }
      if (tgt && !s.t) leftAt = performance.now();
      tgt = s.t || null;
      cls.toggle('snap', !!tgt);
      cls.toggle('self', !!tgt?.matches(SELF));
      // 位置：吸附时插值；刚离开按钮的 140ms 内插值系数从 0.3 渐变到 1（回到鼠标位置是连续的，不会最后“跳”一下）；其余时间直接等于鼠标位置
      const sinceLeft = performance.now() - leftAt,
        kp = tgt ? k : Math.min(1, k + ((1 - k) * sinceLeft) / 140),
        easing = !tgt && kp < 1;
      cx += (tx - cx) * kp;
      cy += (ty - cy) * kp;
      w += (tw - w) * k;
      h += (th - h) * k;
      r += (tr - r) * k;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.borderRadius = `${r}px`;
      el.style.translate = `${cx - w / 2}px ${cy - h / 2}px`; // 用 translate 属性而不是 transform：按下时的 scale 排在它之后，只缩圆点本身，不会把位置一起往左上角缩
      // 到位了就停：鼠标停在链接上不动时不再每帧空转，下次 pointermove / scroll 再唤醒
      return (
        easing || Math.abs(tw - w) + Math.abs(th - h) + Math.abs(tr - r) + Math.abs(tx - cx) + Math.abs(ty - cy) > 0.3
      );
    };
    const wake = loop(frame);
    const kick = () => {
      if (shown) wake();
    };
    addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') {
          root.classList.remove('ptr-on');
          el.classList.remove('on');
          shown = false;
          return;
        }
        x = e.clientX;
        y = e.clientY;
        if (!shown) {
          shown = true;
          cx = x;
          cy = y;
          root.classList.add('ptr-on');
        }
        el.classList.add('on');
        kick();
      },
      { passive: true },
    );
    document.documentElement.addEventListener('mouseleave', () => el.classList.remove('on'));
    addEventListener('blur', () => el.classList.remove('on'));
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') el.classList.add('down');
    });
    addEventListener('pointerup', () => el.classList.remove('down'));
    addEventListener('scroll', kick, { passive: true }); // 滚动时鼠标不动，但下面的东西变了
  }
}
