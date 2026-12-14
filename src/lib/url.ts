// 站内地址都从这里拼：网站可能部署在子路径下（GitHub Pages 是 /personal-site/），以后换成自己的域名时只改 astro.config.mjs 的 base。

/** 网站根地址，总是以 / 结尾 */
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/** 站内页面或文件的地址：url('writing/foo/') → /personal-site/writing/foo/ */
export const url = (path = '') => base + path.replace(/^\//, '');
