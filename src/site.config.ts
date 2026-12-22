// 站点集中配置：改这个文件 + src/content/ + astro.config.mjs 的 site，就能把模板变成你自己的个人站。
// 保持纯可擦除 TypeScript 语法（不用 enum 等运行时语法），以便 Node 工具脚本和测试直接导入。

export type Locale = 'zh' | 'en';

export type NavItem = {
  /** 对应首页区块的 id（或栏目标识，如 writing） */
  id: string;
  /** 顶栏显示的文字 */
  label: string;
  /** 小屏幕导航的短标题 */
  shortLabel?: string;
  /** 子页面上点这一项跳到哪里；留空默认跳回首页 #<id>，writing 默认跳 writing/ */
  subpagePath?: string;
};

export type SocialKey = 'github' | 'email' | 'rss' | 'x' | 'link';

export type SocialLink = {
  kind: SocialKey;
  label: string;
  /** 留空时：github/email 自动取自 profile.yaml，rss 自动取对应语言的 rss.xml */
  href?: string;
};

export interface LocaleBundle {
  /** HTML lang 属性，如 'zh-CN' 或 'en' */
  htmlLang: string;
  /** OpenGraph locale，如 'zh_CN' 或 'en_US' */
  ogLocale: string;
  /** RSS <language>，如 'zh-cn' 或 'en-us' */
  rssLang: string;
  /** 分享卡片图路径（相对 public/） */
  ogImage: string;
  /** 顶栏导航项（顺序即显示顺序；删减或重命名不会导致脚本报错） */
  nav: NavItem[];
  /** 首页各区块标题、副标与配置 */
  sections: {
    news: { title: string; latin: string; navOwner: string };
    experience: { title: string; latin: string };
    projects: { title: string; latin: string; codeLinkLabel: string };
    writing: { title: string; latin: string; latestCount: number };
    awards: { title: string; latin: string };
  };
  /** 首屏插画下方的社交/入口图标 */
  socials: SocialLink[];
  /** 界面固定文案 */
  ui: {
    rssTitleSuffix: string;
    skipToContent: string;
    backToTop: string;
    backToHome: string;
    mainNavLabel: string;
    aboutSectionLabel: string;
    socialNavLabel: string;
    shuffleArtLabel: string;
    portraitAlt: string;
    themeToggleLabel: string;
    switchToLightLabel: string;
    switchToDarkLabel: string;
    switchLangText: string;
    switchLangLabel: string;
    untranslatedBadge: string;
    creditPrefix: string;
    creditJoiner: string;
    creditPrimaryLabel: string;
    creditSourceLabel: string;
    allPostsText: (count: number) => string;
    writingDescription: string;
    writingNotePrefix: (count: number) => string;
    writingNoteRssSuffix: string;
    pagerLabel: string;
    olderPostLabel: string;
    newerPostLabel: string;
    runnerAriaLabel: (motto: string) => string;
    runnerRoleDescription: string;
    runnerStart: string;
    runnerMilestone: (score: number) => string;
    runnerGameOver: (score: number, best: number) => string;
    copyrightSeparator: string;
    notFoundTitle: string;
    notFoundDescription: string;
    notFoundLead: string;
    notFoundBackHome: string;
    notFoundOr: string;
    notFoundAllPosts: string;
    notFoundEnd: string;
  };
}

export interface SiteConfig {
  /** 启用的语言列表：设为 ['zh'] 或 ['en'] 时自动隐藏切换按钮且仅保留单语言 */
  locales: readonly Locale[];
  defaultLocale: Locale;
  /** 开源仓库地址（用于生成配图出处页撤图链接等；留空则省略） */
  repoUrl?: string;
  /** 版权起始年份；当前年份大于起始年份时自动显示为 2026–2027 */
  copyrightStartYear: number;
  /** 页尾点阵格言（也会用于小恐龙画布的无障碍描述） */
  motto: string;
  /**
   * 字体策略：
   * - 'bundled'：随站点打包 Geist + 思源黑体（纯英文页因 unicode-range 自动跳过中文字体分片）
   * - 'system'：只用系统无衬线字体（0 KB 字体下载，极致首屏速度）
   */
  fonts: 'bundled' | 'system';
  /**
   * 首屏插画与项目随机横幅模式：
   * - 'pool'：从图池 JSON 随机抽取（支持“换一张”按钮和插画取色）
   * - 'static'：使用一张固定本地图片（零额外 fetch，适合个人头像/固定封面）
   */
  portrait: {
    mode: 'pool' | 'static';
    /** mode === 'pool' 时的图池清单路径（相对 public/） */
    poolUrl: string;
    /** 每次打开页面先显示的竖图编号，用 npm run pick 挑选；留空则每次随机 */
    firstId: string;
    /** mode === 'static' 时的图片路径（相对 public/，如 'avatar.webp'） */
    staticSrc?: string;
    /** mode === 'static' 时可选的左下角简短署名 */
    creditText?: string;
  };
  /** 按需开关每一项动效（glass 控制液态透镜折射与鼠标弹性高光，关闭后顶栏保留轻透纯 CSS 样式） */
  features: {
    waves: boolean;
    glass: boolean;
    mark: boolean;
    sunmoon: boolean;
    pointer: boolean;
    runner: boolean;
    totop: boolean;
    nameWeight: boolean;
  };
  /** 中英双语各自完整的导航、标题与界面文案 */
  i18n: Record<Locale, LocaleBundle>;
}

export const site: SiteConfig = {
  locales: ['zh', 'en'],
  defaultLocale: 'zh',
  repoUrl: 'https://github.com/imAlpaCat/imAlpaCat.github.io',
  copyrightStartYear: 2026,
  motto: 'Per aspera ad astra',
  fonts: 'bundled',
  portrait: {
    mode: 'pool',
    poolUrl: 'art/pool.json',
    firstId: '8o9qo2',
  },
  features: {
    waves: true,
    glass: true,
    mark: true,
    sunmoon: true,
    pointer: true,
    runner: true,
    totop: true,
    nameWeight: true,
  },
  i18n: {
    zh: {
      htmlLang: 'zh-CN',
      ogLocale: 'zh_CN',
      rssLang: 'zh-cn',
      ogImage: 'og.png',
      nav: [
        { id: 'about', label: '自述' },
        { id: 'news', label: '近事' },
        { id: 'experience', label: '履迹' },
        { id: 'projects', label: '所作' },
        { id: 'writing', label: '札记', subpagePath: 'writing/' },
        { id: 'awards', label: '奖誉' },
      ],
      sections: {
        news: { title: '近事', latin: 'News', navOwner: 'news' },
        experience: { title: '履迹', latin: 'Experience' },
        projects: { title: '所作', latin: 'Projects', codeLinkLabel: '查看代码' },
        writing: { title: '札记', latin: 'Writing', latestCount: 4 },
        awards: { title: '奖誉', latin: 'Awards' },
      },
      socials: [
        { kind: 'github', label: 'GitHub' },
        { kind: 'email', label: '写信' },
        { kind: 'rss', label: 'RSS' },
      ],
      ui: {
        rssTitleSuffix: '的札记',
        skipToContent: '跳到正文',
        backToTop: '回到顶部',
        backToHome: '回到首页',
        mainNavLabel: '主导航',
        aboutSectionLabel: '关于我',
        socialNavLabel: '在别处找到我',
        shuffleArtLabel: '换一张插画',
        portraitAlt: '随机插画',
        themeToggleLabel: '切换深浅色',
        switchToLightLabel: '切换到浅色',
        switchToDarkLabel: '切换到深色',
        switchLangText: 'EN',
        switchLangLabel: 'EN — Switch to English',
        untranslatedBadge: 'EN',
        creditPrefix: '图：',
        creditJoiner: '，',
        creditPrimaryLabel: 'Wallhaven',
        creditSourceLabel: '原出处',
        allPostsText: (count) => `全部 ${count} 篇札记`,
        writingDescription: '全部札记，从新到旧。',
        writingNotePrefix: (count) => `共 ${count} 篇，也可以用 `,
        writingNoteRssSuffix: ' 订阅。',
        pagerLabel: '上一篇和下一篇',
        olderPostLabel: '更早',
        newerPostLabel: '更新',
        runnerAriaLabel: (motto) => `${motto}。点一下开始小恐龙跳跃游戏：空格或上方向键跳，下方向键趴下。`,
        runnerRoleDescription: '互动点阵小游戏',
        runnerStart: '游戏开始',
        runnerMilestone: (score) => `已达 ${score} 分`,
        runnerGameOver: (score, best) => `游戏结束，得分 ${score}，最高 ${best}。按空格键重新开始。`,
        copyrightSeparator: '。',
        notFoundTitle: '404',
        notFoundDescription: '这个地址没有对应的页面。',
        notFoundLead: '你似乎走到了一个不存在的地方。',
        notFoundBackHome: '回到首页',
        notFoundOr: '，或者看看',
        notFoundAllPosts: '全部札记',
        notFoundEnd: '。',
      },
    },
    en: {
      htmlLang: 'en',
      ogLocale: 'en_US',
      rssLang: 'en-us',
      ogImage: 'og-en.png',
      nav: [
        { id: 'about', label: 'About', shortLabel: 'Bio' },
        { id: 'news', label: 'News' },
        { id: 'experience', label: 'Work' },
        { id: 'projects', label: 'Projects', shortLabel: 'Code' },
        { id: 'writing', label: 'Writing', shortLabel: 'Blog', subpagePath: 'writing/' },
        { id: 'awards', label: 'Awards' },
      ],
      sections: {
        news: { title: 'News', latin: '近事', navOwner: 'news' },
        experience: { title: 'Experience', latin: '履迹' },
        projects: { title: 'Projects', latin: '所作', codeLinkLabel: 'Source' },
        writing: { title: 'Writing', latin: '札记', latestCount: 4 },
        awards: { title: 'Awards', latin: '奖誉' },
      },
      socials: [
        { kind: 'github', label: 'GitHub' },
        { kind: 'email', label: 'Email' },
        { kind: 'rss', label: 'RSS' },
      ],
      ui: {
        rssTitleSuffix: ' — Writing',
        skipToContent: 'Skip to content',
        backToTop: 'Back to top',
        backToHome: 'Back to home',
        mainNavLabel: 'Primary navigation',
        aboutSectionLabel: 'About me',
        socialNavLabel: 'Find me elsewhere',
        shuffleArtLabel: 'Shuffle illustration',
        portraitAlt: 'Curated illustration',
        themeToggleLabel: 'Toggle color theme',
        switchToLightLabel: 'Switch to light mode',
        switchToDarkLabel: 'Switch to dark mode',
        switchLangText: '中',
        switchLangLabel: '中 — 切换到中文',
        untranslatedBadge: '中文',
        creditPrefix: 'Art: ',
        creditJoiner: ', ',
        creditPrimaryLabel: 'Wallhaven',
        creditSourceLabel: 'Source',
        allPostsText: (count) => (count === 1 ? '1 post' : `All ${count} posts`),
        writingDescription: 'All notes and essays, newest first.',
        writingNotePrefix: (count) => `${count} ${count === 1 ? 'post' : 'posts'} in total — also available via `,
        writingNoteRssSuffix: '.',
        pagerLabel: 'Previous and next posts',
        olderPostLabel: 'Older',
        newerPostLabel: 'Newer',
        runnerAriaLabel: (motto) =>
          `${motto}. Click or press Space to start the dot-matrix runner game: Space or Up to jump, Down to duck.`,
        runnerRoleDescription: 'interactive canvas game',
        runnerStart: 'Game started',
        runnerMilestone: (score) => `Reached ${score} points`,
        runnerGameOver: (score, best) => `Game over. Score ${score}, best ${best}. Press Space to restart.`,
        copyrightSeparator: '. ',
        notFoundTitle: '404',
        notFoundDescription: 'There is no page at this address.',
        notFoundLead: 'Looks like you wandered off the map.',
        notFoundBackHome: 'Back home',
        notFoundOr: ', or browse ',
        notFoundAllPosts: 'all writing',
        notFoundEnd: '.',
      },
    },
  },
};
