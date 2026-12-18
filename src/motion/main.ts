// 页面上全部动效的入口。全站共用的效果按 site.config.ts 的 features 开关启动，文案按 body[data-lang] 自动切换。

import { base, url } from '../lib/url';
import { type Locale, site } from '../site.config';
import { initGlass } from './glass';
import { initLanguage } from './language';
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
  const lang = (document.body.dataset.lang === 'en' ? 'en' : 'zh') as Locale;
  const { ui } = site.i18n[lang];
  const { features, portrait } = site;
  initNavPill(home ? 'follow' : (document.body.dataset.section ?? null));
  const arrival = initLanguage();
  // 先初始化海浪，确保 static 头像命中缓存时 bus.tintFrom 已就绪
  if (features.waves) initWaves();
  if (home) {
    initPortrait({
      arrival,
      mode: portrait.mode,
      poolUrl: portrait.mode === 'pool' ? url(portrait.poolUrl) : '',
      base,
      alt: ui.portraitAlt,
      creditPrefix: ui.creditPrefix,
      creditJoiner: ui.creditJoiner,
      creditPrimaryLabel: ui.creditPrimaryLabel,
      creditSourceLabel: ui.creditSourceLabel,
    });
  }
  if (home && features.nameWeight) initName();
  if (features.mark) initMark();
  initTheme();
  if (features.sunmoon) initSunMoon();
  if (features.glass) initGlass();
  if (features.runner) {
    initRunner({
      start: ui.runnerStart,
      milestone: ui.runnerMilestone,
      gameOver: ui.runnerGameOver,
    });
  }
  if (features.totop) initTotop();
  if (features.pointer) initPointer();
}
