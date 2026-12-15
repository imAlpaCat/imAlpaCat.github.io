// 页面上全部动效的入口。全站共用的效果按 site.config.ts 的 features 开关启动，首页专有的只在首页启动。

import { base, url } from '../lib/url';
import { site } from '../site.config';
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
  const { features, portrait, ui } = site;
  // 先初始化海浪，确保 static 头像命中缓存时 bus.tintFrom 已就绪
  if (features.waves) initWaves();
  if (home) {
    initPortrait({
      mode: portrait.mode,
      poolUrl: portrait.mode === 'pool' ? url(portrait.poolUrl) : '',
      base,
      alt: portrait.alt,
      creditPrefix: ui.creditPrefix,
      creditPrimaryLabel: ui.creditPrimaryLabel,
      creditSourceLabel: ui.creditSourceLabel,
    });
  }
  initNavPill(home ? 'follow' : (document.body.dataset.section ?? null));
  if (home && features.nameWeight) initName();
  if (features.mark) initMark();
  initTheme();
  if (features.sunmoon) initSunMoon();
  if (features.glass) initGlass();
  if (features.runner) initRunner();
  if (features.totop) initTotop();
  if (features.pointer) initPointer();
}
