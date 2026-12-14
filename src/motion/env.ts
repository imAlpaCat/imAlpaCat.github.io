// 各个动效模块共用的小工具和媒体查询。
export const $ = <T extends Element = HTMLElement>(s: string): T => {
  const el = document.querySelector<T>(s);
  if (!el) throw new Error(`页面上缺少元素 ${s}`);
  return el;
};
export const root = document.documentElement;
export const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
export const mqDark = matchMedia('(prefers-color-scheme: dark)');
/** 有悬停能力的精确指针（鼠标、触控板）：自定义指针、名字加粗只在这时开 */
export const fine = matchMedia('(hover:hover) and (pointer:fine)');
/** 当前是不是深色：手动选过就看选的，没选过跟随系统 */
export const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : mqDark.matches);
export const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
export const shuffle = <T>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
/** 跑在页面上的模块之间互相通知用的几个钩子（由各模块初始化时填上） */
export const bus = {
  wakeWaves: () => {},
  ripple: (_x: number, _y: number) => {},
  tintFrom: (_img: HTMLImageElement) => {},
};
