import { fine, mqReduce, root } from './env';

export function initName() {
  /* ---------- 名字：指针越近，笔画越粗 ---------- */
  const chars = [...document.querySelectorAll<HTMLElement>('.name .zh span')],
    cw = chars.map(() => ({ w: 400, t: 400 }));
  let nraf = 0;
  function nameStep() {
    let live = false;
    chars.forEach((el, i) => {
      const c = cw[i];
      c.w += (c.t - c.w) * 0.1;
      if (Math.abs(c.t - c.w) > 0.5) live = true;
      el.style.fontWeight = String(Math.round(c.w));
    });
    nraf = live ? requestAnimationFrame(nameStep) : 0;
  }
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
        if (!nraf) nraf = requestAnimationFrame(nameStep);
      },
      { passive: true },
    );
    root.addEventListener('mouseleave', () => {
      for (const c of cw) c.t = 400;
      if (!nraf) nraf = requestAnimationFrame(nameStep);
    });
  }
}
