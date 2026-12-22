// 页面上全部动效的入口。全站共用的效果按 site.config.ts 的 features 开关启动，文案按 body[data-lang] 自动切换。

import { base, url } from '../lib/url';
import { site } from '../site.config';
import { initGlass } from './glass';
import { initLanguage } from './language';
import { initMark } from './mark';
import { initName } from './name';
import { initNavPill } from './navpill';
import { initPointer } from './pointer';
import { initPortrait } from './portrait';
import { initRunner } from './runner';
import { initShortcuts } from './shortcuts';
import { initSunMoon } from './sunmoon';
import { initTheme } from './theme';
import { initTotop } from './totop';
import { initWaves } from './waves';

const ui = () => site.i18n[document.body.dataset.lang === 'en' ? 'en' : 'zh'].ui;

export function start() {
  const home = document.body.dataset.page === 'home';
  const { features, portrait } = site;
  const refreshNav = initNavPill(home ? 'follow' : (document.body.dataset.section ?? null), features.glass);
  // 先初始化海浪，确保 static 头像命中缓存时 bus.tintFrom 已就绪
  if (features.waves) initWaves();
  const refreshPortrait =
    home &&
    initPortrait({
      mode: portrait.mode,
      poolUrl: portrait.mode === 'pool' ? url(portrait.poolUrl) : '',
      base,
      ui,
    });
  const refreshName = home && features.nameWeight && initName();
  if (features.mark) initMark();
  const refreshTheme = initTheme();
  if (features.sunmoon) initSunMoon();
  if (features.glass) initGlass();
  if (features.runner) {
    initRunner({
      get start() {
        return ui().runnerStart;
      },
      milestone: (score) => ui().runnerMilestone(score),
      gameOver: (score, best) => ui().runnerGameOver(score, best),
    });
  }
  if (features.totop) initTotop();
  if (features.pointer) initPointer();
  initShortcuts();
  initLanguage(() => {
    refreshNav();
    refreshTheme();
    if (refreshName) refreshName();
    if (refreshPortrait) refreshPortrait();
  });
}
