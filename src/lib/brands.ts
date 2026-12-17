import { url } from './url';

// Both locales use [label](key) in bios, news and awards.
const brands = {
  bupt: ['bupt.png', 'https://future.bupt.edu.cn/'],
  'bupt-team': ['bupt.png', 'https://www.bupt.edu.cn/'],
  shlab: ['shlab.png', 'https://www.shlab.org.cn/', 'shlab-full.png'],
  zju: ['zju.png', 'https://www.zju.edu.cn/'],
  bza: ['bza.png', 'https://www.bza.edu.cn/'],
  asc: ['asc.png', 'https://www.asc-events.net/StudentChallenge/ASC26/final-competition.php'],
  xiaomi: ['xiaomi.svg', 'https://www.mi.com/'],
  codex: ['codex.svg', 'https://github.com/openai/codex'],
  antigravity: ['antigravity.svg', 'https://antigravity.google/'],
  claude: ['claude.svg', 'https://github.com/anthropics/claude-code'],
} as const;

export function brand(key: string) {
  if (!Object.hasOwn(brands, key)) throw new Error(`Unknown brand: ${key}`);
  const [file, href, full = file] = brands[key as keyof typeof brands];
  return { src: url(`logos/${file}`), fullSrc: url(`logos/${full}`), href };
}

/** Expand links in the same trusted local HTML used by the bio and news fields. */
export function withLogos(html: string) {
  return html.replace(/\[([^\]]+)\]\(([\w-]+)\)/g, (_, label, key) => {
    const { src, href } = brand(key);
    return `<a class="brand brand-${key}" href="${href}"><img src="${src}" alt="">${label}</a>`;
  });
}
