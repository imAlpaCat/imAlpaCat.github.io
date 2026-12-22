import { $, mqReduce, root } from './env';

// 只更新本站同一页面的译文。画布、顶栏按钮和已加载的插画一直留在当前文档中。
const metadata =
  'meta[name="description"],meta[property],link[rel="alternate"],link[rel="canonical"],script[type="application/ld+json"]';
const textBlocks = '.hero > div, .sec, .doc, .listing, footer p';

function fade(from: number, to: number, duration: number) {
  if (mqReduce.matches) return [];
  const elements = Array.from(document.querySelectorAll(textBlocks)).filter((el) => {
    const rect = el.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  });
  // 旧文案保持在淡出终点，等译文接上后再释放，避免中间闪回全亮。
  return elements.map((el) =>
    el.animate(
      { opacity: [from, to] },
      {
        duration,
        easing: from > to ? 'ease-in' : 'ease-out',
        fill: from > to ? 'forwards' : 'none',
      },
    ),
  );
}

function translate(next: Document) {
  root.dataset.langArrival = '';
  root.lang = next.documentElement.lang;
  document.body.dataset.lang = next.body.dataset.lang;
  document.body.dataset.home = next.body.dataset.home;
  document.title = next.title;
  for (const node of document.head.querySelectorAll(metadata)) node.remove();
  document.head.append(...next.head.querySelectorAll(metadata));

  // 只复制本地化属性，保留交互状态、焦点、画布尺寸和事件监听器。
  for (const selector of ['.mono a', '.nav', '[data-lang-switch]', '#theme', '#totop', '#runner', '#shuffle']) {
    const el = document.querySelector(selector);
    const other = next.querySelector(selector);
    if (!el || !other) continue;
    for (const attr of other.attributes) {
      if (/^(aria-|href|data-.*-label)/.test(attr.name)) el.setAttribute(attr.name, attr.value);
    }
    if (selector === '[data-lang-switch]') el.replaceChildren(...other.childNodes);
  }
  const nav = $('.nav');
  const links = [...nav.querySelectorAll('a')];
  const translated = [...next.querySelectorAll<HTMLAnchorElement>('.nav a')];
  // 保留已有的触摸目标，仅在两种语言的栏目不一致时重建导航。
  if (links.length === translated.length && links.every((a, i) => a.dataset.id === translated[i].dataset.id)) {
    links.forEach((a, i) => {
      a.setAttribute('href', translated[i].getAttribute('href')!);
      a.replaceChildren(...translated[i].childNodes);
    });
  } else {
    for (const link of links) link.remove();
    nav.append(...translated);
  }
  $('.skip').replaceWith(next.querySelector('.skip')!);
  $('footer p:last-child').replaceWith(next.querySelector('footer p:last-child')!);

  const banners = document.querySelectorAll('#proj .banner[data-random]');
  next.querySelectorAll('#proj .banner[data-random]').forEach((banner, i) => {
    if (banners[i]) banner.replaceWith(banners[i]);
  });
  if (document.body.dataset.page === 'home') {
    // 插画节点始终挂载，避免 iOS 重新解码图片时短暂露出占位符。
    $('.hero').setAttribute('aria-label', next.querySelector('.hero')!.getAttribute('aria-label')!);
    for (const selector of ['.contact', '.mail', '.hero > div']) {
      $(selector).replaceWith(next.querySelector(selector)!);
    }
    for (const section of document.querySelectorAll('main > .sec')) section.remove();
    $('main').append(...next.querySelectorAll('main > .sec'));
  } else {
    $('main').replaceWith(next.querySelector('main')!);
  }
}

export function initLanguage(refresh: () => void) {
  const link = document.querySelector<HTMLAnchorElement>('[data-lang-switch]');
  if (!link) return;
  let path = location.pathname;
  let pending: AbortController | undefined;
  addEventListener('popstate', () => {
    pending?.abort();
    // 浏览器后退、前进跨语言时按对应静态页面恢复，普通锚点仍由浏览器处理。
    if (location.pathname !== path) location.reload();
  });

  link.addEventListener('click', async (event) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0 ||
      link.origin !== location.origin
    )
      return;
    event.preventDefault();
    if (pending) return;
    const target = new URL(link.href);
    const request = new AbortController();
    pending = request;
    let outgoing: Animation[] = [];
    try {
      // 等译文就绪再淡出，慢网时原页面保持完整可读。
      const response = await fetch(target, { signal: request.signal, redirect: 'error' });
      if (!response.ok) throw new Error('Translation unavailable');
      const next = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (request.signal.aborted) return;
      if (
        next.documentElement.lang !== link.hreflang ||
        !next.querySelector('[data-lang-switch]') ||
        next.body.dataset.page !== document.body.dataset.page ||
        next.body.dataset.section !== document.body.dataset.section ||
        next.querySelector('main')?.className !== $('main').className
      ) {
        location.assign(target);
        return;
      }
      outgoing = fade(1, 0.34, 145);
      await Promise.allSettled(outgoing.map((a) => a.finished));
      if (request.signal.aborted) return;
      const id = target.hash.slice(1) || 'about';
      const offset = document.getElementById(id)?.getBoundingClientRect().top;
      history.pushState(null, '', target);
      path = location.pathname;
      translate(next);
      const anchor = document.getElementById(id);
      if (anchor && offset !== undefined) {
        scrollBy({ top: anchor.getBoundingClientRect().top - offset, behavior: 'instant' });
      }
      refresh();
      fade(0.34, 1, 245);
    } catch {
      if (!request.signal.aborted) location.assign(target);
    } finally {
      for (const a of outgoing) a.cancel();
      pending = undefined;
    }
  });
}
