import { $, isDark, mqReduce, onThemeChange, root } from './env';

/** 深浅色开关：图标显示当前是哪种；手动选过就记住，没选过跟随系统。 */
export function initTheme() {
  const themeBtn = $('#theme');
  const toLight = themeBtn.dataset.lightLabel || '切换到浅色';
  const toDark = themeBtn.dataset.darkLabel || '切换到深色';
  const syncTheme = () => {
    const d = isDark();
    themeBtn.setAttribute('aria-label', d ? toLight : toDark);
    if (root.dataset.theme) {
      for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')) {
        m.content = d ? '#0f1012' : '#ffffff';
      }
    }
  };
  const toggle = () => {
    const t = isDark() ? 'light' : 'dark';
    root.dataset.theme = t;
    try {
      localStorage.setItem('theme', t);
    } catch {
      /* 存储不可用：只在本次打开有效 */
    }
  };
  let current: ViewTransition | undefined;
  themeBtn.addEventListener('click', () => {
    if (mqReduce.matches || !document.startViewTransition) return toggle();
    const rect = themeBtn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.style.setProperty('--theme-origin', `${x}px ${y}px`);
    root.style.setProperty('--theme-reach', `${radius}px`);
    root.classList.add('theme-reveal');
    const transition = document.startViewTransition(toggle);
    // 连续切换时，浏览器可以中止尚未绘制的上一帧。
    transition.ready.catch(() => {});
    current = transition;
    transition.finished.finally(() => {
      if (transition !== current) return;
      current = undefined;
      root.classList.remove('theme-reveal');
      root.style.removeProperty('--theme-origin');
      root.style.removeProperty('--theme-reach');
    });
  });
  onThemeChange(syncTheme);
  syncTheme();
}
