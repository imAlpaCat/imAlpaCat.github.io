// 页面上全部动效的入口。全站共用的效果每页都启动，首页专有的（随机插画、名字）只在首页启动。
// 首页的初始化顺序和单文件版 v1.0 相同：有几处用到随机数（配图、眨眼、云朵），
// 顺序一样，测试里固定种子后截图才能逐像素对上。

import { base, url } from '../lib/url';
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
  const home = document.body.dataset.page === 'home';
  if (home) initPortrait(url('art/pool.json'), base);
  initNavPill(home ? 'follow' : (document.body.dataset.section ?? null));
  if (home) initName();
  initWaves();
  initMark();
  initTheme();
  initSunMoon();
  initGlass();
  initRunner();
  initTotop();
  initPointer();
}
