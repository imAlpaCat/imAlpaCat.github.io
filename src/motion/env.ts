// 各个动效模块共用的小工具、媒体查询、CSS 变量读取与主题订阅。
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
export const shuffle = <T>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 全站共用一个隐藏探针元素解析 light-dark() 自定义属性，避免各模块重复往 body 插节点
let probe: HTMLElement | null = null;
export function cssVar(name: string): string {
  if (!probe) {
    probe = document.createElement('i');
    probe.hidden = true;
    probe.setAttribute('aria-hidden', 'true');
    document.body.append(probe);
  }
  probe.style.color = `var(--${name})`;
  return getComputedStyle(probe).color;
}

// 全站共用一个 MutationObserver 与媒体查询监听主题切换，避免每个模块各挂一份
const themeListeners = new Set<() => void>();
let themeWatching = false;
export function onThemeChange(fn: () => void): () => void {
  themeListeners.add(fn);
  if (!themeWatching) {
    themeWatching = true;
    const emit = () => {
      for (const cb of themeListeners) cb();
    };
    new MutationObserver(emit).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    mqDark.addEventListener('change', emit);
  }
  return () => themeListeners.delete(fn);
}

// 单块玻璃随底下画面翻成浅色或深色后，画在画布上的图标要重新取色
const toneListeners = new Set<() => void>();
export const onToneChange = (fn: () => void) => toneListeners.add(fn);
export const emitToneChange = () => {
  for (const cb of toneListeners) cb();
};

const reduceListeners = new Set<() => void>();
let reduceWatching = false;
export function onReduceMotionChange(fn: () => void): () => void {
  reduceListeners.add(fn);
  if (!reduceWatching) {
    reduceWatching = true;
    mqReduce.addEventListener('change', () => {
      for (const cb of reduceListeners) cb();
    });
  }
  return () => reduceListeners.delete(fn);
}

export type PortraitReveal = (image: HTMLImageElement) => Animation | undefined;
export type WaveLayer = (ctx: CanvasRenderingContext2D, now: number, width: number, height: number) => void;

/** 跑在页面上的模块之间互相通知用的几个钩子（由各模块初始化时填上） */
export const bus = {
  expression: (_face: 'reset' | 'record' | 'wake' | 'blink', _duration: number) => {},
  startRunner: () => {},
  resetRunner: () => {},
  shufflePortrait: (_reveal?: PortraitReveal) => {},
  wavePhase: 0,
  waveLayer: undefined as WaveLayer | undefined,
  waveEffect: undefined as
    | undefined
    | ((
        now: number,
        index: number,
        x: number,
        y: number,
        width: number,
        height: number,
      ) => { x: number; y: number; intensity: number; phase?: number; opacity?: number }),
  wakeWaves: () => {},
  ripple: (_x: number, _y: number) => {},
  tintFrom: (_img: HTMLImageElement) => {},
};
