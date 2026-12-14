// 站内地址都从这里拼：网站可能部署在子路径下（astro.config.mjs 的 base，现在是根路径 /），改 base 时站内链接跟着变。

/** 网站根地址，总是以 / 结尾 */
export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/** 站内页面或文件的地址：url('writing/foo/') → /writing/foo/（base 是 /blog 时则是 /blog/writing/foo/） */
export const url = (path = '') => base + path.replace(/^\//, '');
