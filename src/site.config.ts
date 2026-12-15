// 站点集中配置：改这个文件 + src/content/ + astro.config.mjs 的 site，就能把模板变成你自己的个人站。
// 保持纯可擦除 TypeScript 语法（不用 enum 等运行时语法），以便 Node 工具脚本和测试直接导入。

export type NavItem = {
  /** 对应首页区块的 id（或栏目标识，如 writing） */
  id: string;
  /** 顶栏显示的文字 */
  label: string;
  /** 子页面上点这一项跳到哪里；留空默认跳回首页 #<id>，writing 默认跳 /writing/ */
  subpagePath?: string;
};

export type SocialKey = 'github' | 'email' | 'rss' | 'x' | 'link';

export type SocialLink = {
  kind: SocialKey;
  label: string;
  /** 留空时：github/email 自动取自 profile.yaml，rss 自动取 rss.xml */
  href?: string;
};

export interface SiteConfig {
  /** HTML lang 属性，如 'zh-CN' 或 'en' */
  lang: string;
  /** OpenGraph locale，如 'zh_CN' 或 'en_US' */
  ogLocale: string;
  /** RSS <language>，如 'zh-cn' 或 'en-us' */
  rssLang: string;
  /** 开源仓库地址（用于生成配图出处页撤图链接等；留空则省略） */
  repoUrl?: string;
  /** 版权起始年份；当前年份大于起始年份时自动显示为 2026–2027 */
  copyrightStartYear: number;
  /** 页尾点阵格言（也会用于小恐龙画布的无障碍描述） */
  motto: string;
  /**
   * 字体策略：
   * - 'bundled'：随站点打包 Geist + 思源黑体（观感一致，零第三方请求）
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
    /** mode === 'static' 时的图片路径（相对 public/，如 'avatar.webp'） */
    staticSrc?: string;
    /** 首屏插画的替代文本 */
    alt: string;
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
  /** 顶栏导航项（顺序即显示顺序；删减或重命名不会导致脚本报错） */
  nav: NavItem[];
  /** 首页各区块标题、西文副标与配置 */
  sections: {
    news: { title: string; latin: string; navOwner: string };
    experience: { title: string; latin: string };
    projects: { title: string; latin: string; codeLinkLabel: string };
    writing: { title: string; latin: string; latestCount: number };
    awards: { title: string; latin: string };
  };
  /** 首屏插画下方的社交/入口图标 */
  socials: SocialLink[];
  /** 界面固定文案（切换站点语言或定制语气只需改这一块） */
  ui: {
    homeTitleSuffix: string;
    rssTitleSuffix: string;
    skipToContent: string;
    backToTop: string;
    backToHome: string;
    mainNavLabel: string;
    aboutSectionLabel: string;
    socialNavLabel: string;
    shuffleArtLabel: string;
    themeToggleLabel: string;
    switchToLightLabel: string;
    switchToDarkLabel: string;
    creditPrefix: string;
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
    notFoundTitle: string;
    notFoundDescription: string;
    notFoundLead: string;
    notFoundBackHome: string;
    notFoundOr: string;
    notFoundAllPosts: string;
  };
}

export const site: SiteConfig = {
  lang: 'zh-CN',
  ogLocale: 'zh_CN',
  rssLang: 'zh-cn',
  repoUrl: 'https://github.com/imAlpaCat/imAlpaCat.github.io',
  copyrightStartYear: 2026,
  motto: 'Per aspera ad astra',
  fonts: 'bundled',
  portrait: {
    mode: 'pool',
    poolUrl: 'art/pool.json',
    alt: '随机插画',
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
  nav: [
    { id: 'about', label: '其人' },
    { id: 'experience', label: '履迹' },
    { id: 'projects', label: '所作' },
    { id: 'writing', label: '札记', subpagePath: 'writing/' },
    { id: 'awards', label: '嘉许' },
  ],
  sections: {
    news: { title: '近事', latin: 'News', navOwner: 'about' },
    experience: { title: '履迹', latin: 'Experience' },
    projects: { title: '所作', latin: 'Projects', codeLinkLabel: '查看代码' },
    writing: { title: '札记', latin: 'Writing', latestCount: 4 },
    awards: { title: '嘉许', latin: 'Honors' },
  },
  socials: [
    { kind: 'github', label: 'GitHub' },
    { kind: 'email', label: '写信' },
    { kind: 'rss', label: 'RSS' },
  ],
  ui: {
    homeTitleSuffix: '的个人站',
    rssTitleSuffix: '的札记',
    skipToContent: '跳到正文',
    backToTop: '回到顶部',
    backToHome: '回到首页',
    mainNavLabel: '主导航',
    aboutSectionLabel: '关于我',
    socialNavLabel: '在别处找到我',
    shuffleArtLabel: '换一张插画',
    themeToggleLabel: '切换深浅色',
    switchToLightLabel: '切换到浅色',
    switchToDarkLabel: '切换到深色',
    creditPrefix: '图：',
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
    notFoundTitle: '找不到这个页面',
    notFoundDescription: '这个地址没有对应的页面。',
    notFoundLead: '地址可能打错了，或者页面已经挪走了。',
    notFoundBackHome: '回到首页',
    notFoundOr: '，或者看看',
    notFoundAllPosts: '全部札记',
  },
};
