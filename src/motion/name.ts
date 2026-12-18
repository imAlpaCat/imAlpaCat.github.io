import { fine, mqReduce, root } from './env';
import { follow, loop } from './loop';

export function initName() {
  /* ---------- 名字：指针越近，笔画越粗 ---------- */
  let chars: HTMLElement[];
  let cw: { w: number; t: number }[];
  function refresh() {
    chars = [...document.querySelectorAll<HTMLElement>('.name .zh span')];
    cw = chars.map(() => ({ w: 400, t: 400 }));
  }
  refresh();
  const wake = loop((_, dt) => {
    let live = false;
    chars.forEach((el, i) => {
      const c = cw[i];
      c.w += (c.t - c.w) * follow(0.1, dt);
      if (Math.abs(c.t - c.w) > 0.5) live = true;
      el.style.fontWeight = String(Math.round(c.w));
    });
    return live;
  });
  if (fine.matches) {
    addEventListener(
      'pointermove',
      (e) => {
        if (mqReduce.matches) return;
        chars.forEach((el, i) => {
          const b = el.getBoundingClientRect(),
            d = Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2)),
            k = Math.max(0, 1 - d / (b.width * 4));
          cw[i].t = 400 + 380 * k * k;
        });
        wake();
      },
      { passive: true },
    );
    root.addEventListener('mouseleave', () => {
      for (const c of cw) c.t = 400;
      wake();
    });
  }
  return refresh;
}
