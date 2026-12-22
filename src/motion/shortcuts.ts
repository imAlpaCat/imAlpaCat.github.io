const terminal = () => import('./shell').then(({ openShell }) => openShell());
const play = (target?: HTMLElement) => import('./surprise').then(({ surprise }) => surprise(target));

export function initShortcuts() {
  const code = [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'b',
    'a',
  ];
  let position = 0;
  addEventListener('keydown', (e) => {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.isComposing ||
      (e.target as Element).closest?.('input,textarea,[contenteditable],dialog')
    )
      return;
    if (e.key === '`' || e.key === '~') {
      e.preventDefault();
      void terminal();
      return;
    }
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    position = key === code[position] ? position + 1 : key === code[0] ? 1 : 0;
    if (position === code.length) {
      position = 0;
      void play();
    }
  });
  document.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('[data-reset]');
    if (button) void play(button);
  });

  // 长按字标打开终端；窄屏隐藏了字标，改为长按首个导航项。移动手指或松手则取消。
  // 导航项上的滑块本来就能按住拖，所以宽屏不占用它，窄屏也要按得更久才算。
  let timer: number | undefined;
  let start: PointerEvent | undefined;
  let held: Element | null = null;
  const cancel = () => {
    clearTimeout(timer);
    start = undefined;
  };
  const mono = document.querySelector<HTMLElement>('.mono')!;
  const trigger = (e: Event) =>
    (e.target as Element).closest(
      // 首项被选中时，盖在上面的是玻璃滑块
      mono.offsetWidth ? '.mono a' : '.nav a:first-of-type, .nav:has(> a:first-of-type[aria-current]) + .bead',
    );
  const bar = document.querySelector<HTMLElement>('.top')!;
  bar.addEventListener('pointerdown', (e) => {
    cancel();
    held = null;
    const link = trigger(e);
    if (e.button !== 0 || !link || !e.isPrimary) return;
    start = e;
    timer = window.setTimeout(
      () => {
        held = link;
        void terminal();
      },
      mono.offsetWidth ? 580 : 1200,
    );
  });
  addEventListener(
    'pointermove',
    (e) => {
      if (start && Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) > 10) cancel();
    },
    { passive: true },
  );
  for (const type of ['pointerup', 'pointercancel', 'blur', 'scroll'])
    addEventListener(type, cancel, { passive: true });
  // 长按期间打开 dialog 后，移动浏览器可能把松手合成一次点在遮罩上的点击。
  bar.addEventListener(
    'touchend',
    (event) => {
      if (!held) return;
      if (event.cancelable) event.preventDefault();
      document.querySelector<HTMLInputElement>('.shell[open] input')?.focus({ preventScroll: true });
      held = null;
    },
    { passive: false },
  );
  bar.addEventListener('contextmenu', (e) => {
    if ((start?.pointerType === 'touch' || held) && trigger(e)) e.preventDefault();
  });
  bar.addEventListener(
    'click',
    (e) => {
      if (held && trigger(e) === held) {
        e.preventDefault();
        e.stopImmediatePropagation();
        held = null;
      }
    },
    true,
  );
}
