import { $, root } from './env';

/**
 * 顶栏导航：滚过 48px 顶栏浮起成玻璃；玻璃高光跟着鼠标。
 * 首页上（section === 'follow'）从 DOM 动态发现导航项与区块，删减或重命名栏目不会崩溃；
 * 子页面上胶囊固定停在所属栏目，不属于任何栏目（如 404）就不显示。
 */
export function initNavPill(section: 'follow' | string | null) {
  const follow = section === 'follow';
  const nav = $('.nav');
  const pill = nav.querySelector('i')!;
  let links: HTMLAnchorElement[];
  const tracked: { el: HTMLElement; navId: string }[] = [];
  let firstId = '';
  let lastId = '';
  let activeId = '';

  function refresh() {
    links = [...nav.querySelectorAll<HTMLAnchorElement>('a[data-id]')];
    firstId = links[0]?.dataset.id ?? '';
    lastId = links.at(-1)?.dataset.id ?? firstId;
    tracked.length = 0;
    if (follow) {
      const validIds = new Set(links.map((link) => link.dataset.id));
      for (const el of document.querySelectorAll<HTMLElement>('section[id]')) {
        const navId = el.dataset.navOwner || el.id;
        if (validIds.has(navId)) tracked.push({ el, navId });
      }
    }
    spy();
  }

  function select(id: string) {
    const a = links.find((l) => l.dataset.id === id);
    if (!a) return;
    activeId = id;
    for (const l of links) l.toggleAttribute('aria-current', l === a);
    pill.style.width = `${a.offsetWidth}px`;
    pill.style.translate = `${a.offsetLeft}px 0`;
    pill.style.opacity = '1';
  }

  function spy() {
    if (!follow) {
      if (section) select(section);
      return;
    }
    if (!tracked.length) return;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) return select(lastId);
    let cur = firstId;
    for (const item of tracked) {
      if (item.el.getBoundingClientRect().top < innerHeight * 0.33) cur = item.navId;
    }
    select(cur);
  }

  const lift = () => root.classList.toggle('lifted', scrollY > 48);

  // 触屏 WebKit 偶尔提前结束锚点滚动。仅在滚动停稳且用户没有接手时补齐位置。
  if (follow && matchMedia('(pointer: coarse)').matches) {
    nav.addEventListener('click', (event) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-id]');
      if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      const watch = new AbortController();
      const options = { signal: watch.signal, passive: true };
      let timer: number;
      const cancel = () => {
        clearTimeout(timer);
        watch.abort();
      };
      const settle = () => {
        clearTimeout(timer);
        timer = window.setTimeout(() => {
          cancel();
          if (!target.isConnected || location.hash !== link.hash) return;
          const top = parseFloat(getComputedStyle(root).scrollPaddingTop);
          if (Math.abs(target.getBoundingClientRect().top - top) > 2) target.scrollIntoView({ behavior: 'instant' });
          spy();
        }, 220);
      };
      for (const type of ['pointerdown', 'touchmove', 'wheel', 'keydown']) addEventListener(type, cancel, options);
      addEventListener('scroll', settle, options);
      settle();
    });
  }

  // 首页切换语言时保留当前阅读区块（如在 #projects 点击 EN 直接跳到 /en/#projects）
  const langSwitch = document.querySelector<HTMLAnchorElement>('[data-lang-switch]');
  if (follow && langSwitch) {
    langSwitch.addEventListener('click', () => {
      spy();
      langSwitch.hash = activeId === firstId ? '' : activeId;
    });
  }

  // 玻璃上的高光跟着鼠标走
  for (const el of document.querySelectorAll<HTMLElement>('.nav,.mono,.controls')) {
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

  let raf = 0;
  const onScroll = () => {
    lift();
    if (!follow || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      spy();
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  lift();
  addEventListener('resize', spy);
  document.fonts.ready.then(spy);
  refresh();
  return refresh;
}
