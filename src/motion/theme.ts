import { $, isDark, onThemeChange, root } from './env';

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
  themeBtn.addEventListener('click', () => {
    const t = isDark() ? 'light' : 'dark';
    root.dataset.theme = t;
    try {
      localStorage.setItem('theme', t);
    } catch {
      /* 存储不可用：只在本次打开有效 */
    }
  });
  onThemeChange(syncTheme);
  syncTheme();
}
