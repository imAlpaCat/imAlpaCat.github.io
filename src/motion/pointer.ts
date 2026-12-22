import { fine, mqReduce, root } from './env';
import { follow, loop } from './loop';
import { computeSnapTarget, isSnapSize, leaveEaseFactor } from './pointer-math';

export function initPointer() {
  /* ---------- 指针：iPad 式自适应指针 ----------
   只在精确指针（鼠标/触控板）上启用，并响应设备变化（如平板接拔键盘/鼠标）。 */
  let mounted = false;

  const mount = () => {
    if (mounted || !fine.matches) return;
    mounted = true;

    const el = document.createElement('div');
    el.className = 'ptr';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);

    const TARGET = 'a,button,[role=button],summary,label,select,.bead';
    const SELF = '.ic,.shuffle,.totop,.top a,.top button,.bead';
    const TEXT = 'p,li,h1,h2,h3,h4,h5,h6,figcaption,dd,dt,time,small,b,strong,em,code,pre,td,th,blockquote';

    let x = 0;
    let y = 0;
    let cx = 0;
    let cy = 0;
    let w = 18;
    let h = 18;
    let r = 9;
    let tgt: Element | null = null;
    let leftAt = 0;
    let shown = false;

    const pick = () => {
      const e = document.elementFromPoint(x, y);
      if (!e) return {};
      const t = e.closest(TARGET);
      if (t && !t.closest('#runner')) {
        let rc = t.getBoundingClientRect();
        if (isSnapSize(rc)) {
          for (const q of t.getClientRects()) {
            if (x >= q.left - 2 && x <= q.right + 2 && y >= q.top - 2 && y <= q.bottom + 2) {
              rc = q;
              break;
            }
          }
          return { t, rc };
        }
        return {};
      }
      if (e.closest(TEXT)) return { fs: parseFloat(getComputedStyle(e).fontSize) };
      return {};
    };

    const frame = (_: number, step: number) => {
      const k = mqReduce.matches ? 1 : follow(0.3, step);
      const s = pick();
      const cls = el.classList;
      let tx = x;
      let ty = y;
      let tw = 18;
      let th = 18;
      let tr = 9;
      if (s.t) {
        const cs = getComputedStyle(s.t);
        const snap = computeSnapTarget(s.rc, x, y, parseFloat(cs.borderTopLeftRadius) || 4);
        tx = snap.tx;
        ty = snap.ty;
        tw = snap.tw;
        th = snap.th;
        tr = snap.tr;
      } else if (s.fs) {
        tw = 2;
        th = Math.round(s.fs * 1.3);
        tr = 1;
      }
      if (tgt && !s.t) leftAt = performance.now();
      tgt = s.t || null;
      cls.toggle('snap', !!tgt);
      cls.toggle('self', !!tgt?.matches(SELF));

      const sinceLeft = performance.now() - leftAt;
      const kp = tgt ? k : leaveEaseFactor(k, sinceLeft);
      const easing = !tgt && kp < 1;
      cx += (tx - cx) * kp;
      cy += (ty - cy) * kp;
      w += (tw - w) * k;
      h += (th - h) * k;
      r += (tr - r) * k;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.borderRadius = `${r}px`;
      el.style.translate = `${cx - w / 2}px ${cy - h / 2}px`;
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
          el.classList.remove('on', 'down');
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
    root.addEventListener('mouseleave', () => el.classList.remove('on', 'down'));
    addEventListener('blur', () => el.classList.remove('on', 'down'));
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') el.classList.add('down');
    });
    const clearDown = () => el.classList.remove('down');
    addEventListener('pointerup', clearDown);
    addEventListener('pointercancel', clearDown);
    addEventListener('scroll', kick, { passive: true });
  };

  mount();
  fine.addEventListener('change', mount);
}
