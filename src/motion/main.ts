// 页面上全部动效的入口。初始化顺序和单文件版 v1.0 相同：
// 有几处用到随机数（配图、眨眼、云朵），顺序一样，测试里固定种子后截图才能逐像素对上。
import { initGlass } from './glass';
import { initMark } from './mark';
import { initName } from './name';
import { initNavPill } from './navpill';
import { initPointer } from './pointer';
import { initPortrait } from './portrait';
import { initRunner } from './runner';
import { initSunMoon } from './sunmoon';
import { initTheme } from './theme';
import { initTotop } from './totop';
import { initWaves } from './waves';

export function start() {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  // 还没写正文的札记链接先指向 #，点了不跳到页面顶部
  document.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a[href="#"]')) e.preventDefault();
  });
  initPortrait(`${base}art/pool.json`, base);
  initNavPill();
  initName();
  initWaves();
  initMark();
  initTheme();
  initSunMoon();
  initGlass();
  initRunner();
  initTotop();
  initPointer();
}
