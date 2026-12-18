import { root } from './env';

interface LanguageSwitch {
  url: string;
  time: number;
  offset?: number;
  portrait?: string;
  banners: string[];
}

/** 只在同一标签页切换语言时交接配图和段落位置，普通刷新仍重新抽图。 */
export function initLanguage() {
  const link = document.querySelector<HTMLAnchorElement>('[data-lang-switch]');
  const arrival: LanguageSwitch | undefined = root.dataset.langArrival
    ? JSON.parse(root.dataset.langArrival)
    : undefined;
  if (arrival) {
    root.dataset.langArrival = '';
    const restore = () => {
      const anchor = document.getElementById(location.hash.slice(1) || 'about');
      if (arrival.offset !== undefined && anchor) {
        scrollBy({ top: anchor.getBoundingClientRect().top - arrival.offset, behavior: 'instant' });
      }
      root.classList.add('lang-ready');
    };
    // WebKit 会在 pageshow 后的第一帧再次定位 URL 锚点。
    addEventListener('pageshow', () => requestAnimationFrame(() => requestAnimationFrame(restore)), { once: true });
  }

  // 不给普通链接、刷新或后退添加跨页动效。
  addEventListener('pageswap', (event) => {
    const transition = event.viewTransition;
    if (!transition) return;
    // 跳过跨页动画会让 ready 以 AbortError 结束，导航本身仍会继续。
    transition.ready.catch(() => {});
    if (!link || event.activation?.entry?.url !== link.href) transition.skipTransition();
  });
  link?.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = document.getElementById(link.hash.slice(1) || 'about');
    const next: LanguageSwitch = {
      url: link.href,
      time: Date.now(),
      offset: anchor?.getBoundingClientRect().top,
      portrait: document.querySelector<HTMLElement>('#portrait')?.dataset.art,
      banners: Array.from(
        document.querySelectorAll<HTMLElement>('#proj .banner[data-random]'),
        (el) => el.dataset.art || '',
      ),
    };
    try {
      sessionStorage.setItem('site:language', JSON.stringify(next));
    } catch {
      // 禁用存储时保留原生导航。
    }
  });
  return arrival;
}
