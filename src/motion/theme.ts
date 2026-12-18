import { $, isDark, mqReduce, onThemeChange, root } from './env';

/** 深浅色开关：图标显示当前是哪种；手动选过就记住，没选过跟随系统。 */
export function initTheme() {
  const themeBtn = $('#theme');
  const syncTheme = () => {
    const d = isDark();
    const { lightLabel, darkLabel } = themeBtn.dataset;
    themeBtn.setAttribute('aria-label', d ? lightLabel || '切换到浅色' : darkLabel || '切换到深色');
    if (root.dataset.theme) {
      for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) {
        m.content = d ? '#0f1012' : '#ffffff';
      }
    }
  };
  const apply = (theme: string) => {
    root.dataset.theme = theme;
    try {
      localStorage.setItem('theme', theme);
    } catch {
      /* 存储不可用：只在本次打开有效 */
    }
  };

  let current: ViewTransition | undefined;
  let timer: number | undefined;
  let requested: 'light' | 'dark' | undefined;
  const clear = () => {
    root.classList.remove('theme-reveal', 'theme-fade');
    root.style.removeProperty('--theme-x');
    root.style.removeProperty('--theme-y');
    root.style.removeProperty('--theme-reach');
    root.style.removeProperty('--previous-bg');
  };
  themeBtn.addEventListener('click', () => {
    const theme = (requested ? requested === 'dark' : isDark()) ? 'light' : 'dark';
    requested = undefined;
    current?.skipTransition();
    current = undefined;
    clearTimeout(timer);
    clear();
    if (mqReduce.matches) return apply(theme);

    const rect = themeBtn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty('--theme-x', `${x}px`);
    root.style.setProperty('--theme-y', `${y}px`);
    root.style.setProperty('--theme-reach', `${radius * 1.25}px`);
    root.style.setProperty('--previous-bg', getComputedStyle(document.body).backgroundColor);

    // 高密度触屏直接过渡页面颜色，避免截取和合成两张全屏快照。
    const fade = () => {
      root.classList.remove('theme-reveal');
      root.classList.add('theme-fade');
      timer = window.setTimeout(clear, 560);
    };
    if (matchMedia('(pointer: coarse)').matches || !document.startViewTransition || !CSS.supports('mask-size', '1px')) {
      fade();
      return apply(theme);
    }
    requested = theme;
    root.classList.add('theme-reveal');
    const transition = document.startViewTransition(() => {
      if (current !== transition) return;
      requested = undefined;
      apply(theme);
    });
    current = transition;
    transition.ready.catch(() => {
      if (current === transition) fade();
    });
    transition.finished.finally(() => {
      if (transition !== current) return;
      current = undefined;
      if (!root.classList.contains('theme-fade')) clear();
    });
  });
  onThemeChange(syncTheme);
  syncTheme();
  return syncTheme;
}
