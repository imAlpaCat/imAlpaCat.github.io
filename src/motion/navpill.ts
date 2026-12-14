import { $, root } from './env';

/**
 * 顶栏导航：滚过 48px 顶栏浮起成玻璃；玻璃高光跟着鼠标。
 * 首页上（section 为 'follow'）滚到哪一节胶囊就滑到哪一项；子页面上胶囊固定停在所属栏目，不属于任何栏目（如 404）就不显示。
 */
export function initNavPill(section: 'follow' | string | null) {
  const follow = section === 'follow';
  /* ---------- 导航：滚到哪一节，白色胶囊就滑到哪一项 ---------- */
  const nav = $('.nav'),
    pill = nav.querySelector('i')!,
    links = [...nav.querySelectorAll('a')];
  const owner: Record<string, string> = {
    about: 'about',
    news: 'about',
    experience: 'experience',
    projects: 'projects',
    writing: 'writing',
    awards: 'awards',
  };
  function select(id: string) {
    const a = links.find((l) => l.dataset.id === id);
    if (!a) return;
    for (const l of links) l.toggleAttribute('aria-current', l === a);
    pill.style.width = `${a.offsetWidth}px`;
    pill.style.translate = `${a.offsetLeft}px 0`;
    pill.style.opacity = '1';
  }
  const secs = follow ? Object.keys(owner).map((id) => document.getElementById(id)!) : [];
  function spy() {
    if (!follow) {
      if (section) select(section);
      return;
    }
    // 到底了就选最后一节；否则选顶部已经越过屏幕三分之一的最后一节
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) return select('awards');
    let cur = 'about';
    for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * 0.33) cur = owner[s.id];
    select(cur);
  }
  const lift = () => root.classList.toggle('lifted', scrollY > 48);
  // 玻璃上的高光跟着鼠标走
  for (const el of document.querySelectorAll<HTMLElement>('.nav,.mono,#theme')) {
    el.addEventListener('pointermove', (e: PointerEvent) => {
      const b = el.getBoundingClientRect();
      el.style.setProperty('--gx', `${e.clientX - b.left}px`);
      el.style.setProperty('--gy', `${e.clientY - b.top}px`);
    });
    el.addEventListener('pointerleave', () => {
      el.style.removeProperty('--gx');
      el.style.removeProperty('--gy');
    });
  }
  addEventListener(
    'scroll',
    () => {
      if (follow) spy();
      lift();
    },
    { passive: true },
  );
  lift();
  addEventListener('resize', spy);
  document.fonts.ready.then(spy);
  spy();
}
