import { initBead } from './bead';
import { $, mqReduce, root } from './env';
import { loop } from './loop';

/**
 * 顶栏导航：滚过 48px 顶栏浮起成玻璃；玻璃高光跟着鼠标。
 * 首页上（section === 'follow'）从 DOM 动态发现导航项与区块，删减或重命名栏目不会崩溃；
 * 子页面上胶囊固定停在所属栏目，不属于任何栏目（如 404）就不显示。
 * 开着液态玻璃时，选中滑块是一颗玻璃珠（bead.ts），可以按住左右拖，松手跳到最近的栏目。
 */
export function initNavPill(section: 'follow' | string | null, glass: boolean) {
  const follow = section === 'follow';
  const nav = $('.nav');
  const pill = nav.querySelector('i')!;
  let links: HTMLAnchorElement[];
  const tracked: { el: HTMLElement; navId: string }[] = [];
  let firstId = '';
  let lastId = '';
  let activeId = '';

  const bead = glass ? initBead(nav) : null;
  /** 按住程度：一根略带回弹的弹簧 */
  const held = { x: 0, v: 0, to: 0 };
  let drag: { id: number; from: number; grab: number; moved: boolean } | null = null;
  /** 拖动松手后要去的栏目：页面滚到之前，珠子停在那里等，不跟着途经的栏目跑 */
  let pinned = '';

  // 选中态是一滴水：左右两条边各挂一根弹簧，前沿快、后沿慢，移动时自然拉长，到位后收拢。
  const edges = [
    { x: 0, v: 0, to: 0, k: 0, c: 0 },
    { x: 0, v: 0, to: 0, k: 0, c: 0 },
  ];
  // 各导航项的位置在出发时量一次，流动途中只写不读，不触发重排
  let spots: { a: HTMLAnchorElement; from: number; width: number }[] = [];
  const paint = (flow: number) => {
    const [l, r] = edges;
    pill.style.width = `${(r.x - l.x).toFixed(2)}px`;
    pill.style.translate = `${l.x.toFixed(2)}px 0`;
    pill.style.setProperty('--flow', flow.toFixed(3));
    // 水滴经过时，像透镜一样把字略微放大
    for (const { a, from, width } of spots) {
      const overlap = Math.max(0, Math.min(r.x, from + width) - Math.max(l.x, from)) / width;
      const grow = bead ? (bead.magnifiesItself ? 0 : 0.26 * held.x + 0.1 * flow * (1 - held.x)) : 0.05 * flow;
      a.style.scale = grow > 0.002 && overlap ? (1 + grow * overlap).toFixed(3) : '';
    }
    if (bead) {
      const mid = (l.x + r.x) / 2;
      const gap = Math.min(...spots.map(({ from, width }) => Math.abs(from + width / 2 - mid) / (width / 2)));
      bead.paint(l.x, r.x - l.x, held.x, flow, Math.min(1, gap));
    }
  };
  const pour = loop(
    (_, dt) => {
      // 分小步积分，低帧率时弹簧也稳定
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      for (let s = 0; s < steps; s++) {
        for (const e of edges) {
          e.v += ((e.to - e.x) * e.k - e.v * e.c) * (dt / steps);
          e.x += e.v * (dt / steps);
        }
        held.v += ((held.to - held.x) * 340 - held.v * 24) * (dt / steps);
        held.x += held.v * (dt / steps);
      }
      const calm = Math.abs(held.to - held.x) < 0.003 && Math.abs(held.v) < 0.05;
      if (calm) Object.assign(held, { x: held.to, v: 0 });
      const still = calm && edges.every((e) => Math.abs(e.to - e.x) < 0.1 && Math.abs(e.v) < 4);
      if (still) for (const e of edges) Object.assign(e, { x: e.to, v: 0 });
      paint(still ? 0 : Math.min(1, (Math.abs(edges[0].v) + Math.abs(edges[1].v)) / 700));
      return !still;
    },
    { maxDt: 0.034 },
  );
  function flowTo(left: number, right: number, animate: boolean) {
    const [l, r] = edges;
    if (l.to === left && r.to === right) return;
    spots = links.map((a) => ({ a, from: a.offsetLeft, width: a.offsetWidth }));
    const forward = left > l.x;
    Object.assign(l, { to: left, k: forward ? 170 : 420, c: forward ? 23 : 31 });
    Object.assign(r, { to: right, k: forward ? 420 : 170, c: forward ? 31 : 23 });
    pill.style.opacity = '1';
    if (animate && !mqReduce.matches) return pour();
    for (const e of edges) Object.assign(e, { x: e.to, v: 0 });
    paint(0);
  }

  if (bead) {
    const near = (x: number) =>
      links.reduce((p, a) =>
        Math.abs(a.offsetLeft + a.offsetWidth / 2 - x) < Math.abs(p.offsetLeft + p.offsetWidth / 2 - x) ? a : p,
      );
    const inNav = (e: PointerEvent) => e.clientX - nav.getBoundingClientRect().left + nav.scrollLeft;
    const squeeze = (to: number) => {
      held.to = mqReduce.matches ? 0 : to;
      pour();
    };
    let swallow = false;
    // 按住的是珠子而不是底下的链接：Firefox 长按链接会弹预览、手机长按会弹菜单，都会打断拖动。
    // 单纯点一下时，把点击（连同 Ctrl 等组合键）转交给链接。
    const { el } = bead;
    el.addEventListener('click', (e) => {
      if (swallow) return;
      const { ctrlKey, metaKey, shiftKey, altKey } = e;
      const init = { bubbles: true, cancelable: true, view: window, ctrlKey, metaKey, shiftKey, altKey };
      links.find((l) => l.dataset.id === activeId)?.dispatchEvent(new MouseEvent('click', init));
    });
    el.addEventListener('pointerdown', (e) => {
      if (drag || !e.isPrimary || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const x = inNav(e);
      drag = { id: e.pointerId, from: x, grab: x - (edges[0].x + edges[1].x) / 2, moved: false };
      spots = links.map((l) => ({ a: l, from: l.offsetLeft, width: l.offsetWidth }));
      squeeze(1);
    });
    addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const x = inNav(e);
      if (!drag.moved) {
        // 与“长按首个栏目打开终端”的取消距离一致（shortcuts.ts），拖动时不会误开
        if (Math.abs(x - drag.from) <= 10) return;
        drag.moved = true;
        el.setPointerCapture(drag.id);
        el.classList.add('dragging');
      }
      const first = links[0];
      const end = links[links.length - 1];
      const half = near(x - drag.grab).offsetWidth / 2;
      const mid = Math.min(end.offsetLeft + end.offsetWidth - half, Math.max(first.offsetLeft + half, x - drag.grab));
      Object.assign(edges[0], { to: mid - half, k: 900, c: 48 });
      Object.assign(edges[1], { to: mid + half, k: 900, c: 48 });
      if (mqReduce.matches) for (const s of edges) Object.assign(s, { x: s.to, v: 0 });
      pour();
    });
    const drop = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { moved, grab } = drag;
      drag = null;
      squeeze(0);
      if (!moved) return;
      el.classList.remove('dragging');
      const target = e.type === 'pointerup' ? near(inNav(e) - grab) : links.find((l) => l.dataset.id === activeId);
      if (!target) return;
      flowTo(target.offsetLeft, target.offsetLeft + target.offsetWidth, true);
      // 松手本身会带出一次点击，先吞掉，再按落点跳转
      swallow = true;
      setTimeout(() => {
        swallow = false;
        if (target.dataset.id === activeId) return;
        if (follow) {
          pinned = target.dataset.id!;
          select(pinned);
          rest(500);
        }
        target.click();
      });
    };
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
    let timer = 0;
    const rest = (ms: number) => {
      clearTimeout(timer);
      if (pinned) timer = window.setTimeout(release, ms);
    };
    const release = () => {
      if (!pinned) return;
      pinned = '';
      spy();
    };
    addEventListener('scroll', () => rest(180), { passive: true });
    for (const type of ['wheel', 'touchmove', 'keydown']) addEventListener(type, release, { passive: true });
    addEventListener('resize', () => bead.sync());
    document.fonts.ready.then(() => bead.sync());
    // 玻璃的薄纱层在滑块之后才建好，浮起时再对一次
    new MutationObserver(() => bead.sync()).observe(root, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
  }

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
    bead?.sync();
  }

  function select(id: string) {
    const a = links.find((l) => l.dataset.id === id);
    if (!a) return;
    const moved = activeId !== '' && activeId !== id;
    activeId = id;
    if (!a.hasAttribute('aria-current')) for (const l of links) l.toggleAttribute('aria-current', l === a);
    flowTo(a.offsetLeft, a.offsetLeft + a.offsetWidth, moved);
  }

  function spy() {
    if (drag?.moved) return;
    if (!follow) {
      if (section) select(section);
      return;
    }
    if (!tracked.length) return;
    if (!pinned && innerHeight + scrollY >= document.documentElement.scrollHeight - 4) return select(lastId);
    let cur = firstId;
    for (const item of tracked) {
      if (item.el.getBoundingClientRect().top < innerHeight * 0.33) cur = item.navId;
    }
    if (pinned && cur !== pinned) return;
    pinned = '';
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
