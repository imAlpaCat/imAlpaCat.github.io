// 从完整图池元数据提取给浏览器用的精简清单：只保留页面实际需要的字段（id、img、page、source），
// 去掉原图直链、收藏数与内部过滤标签（blockTags 等不随公开站点下发）。

/** @param {{ id: string; img?: string; page?: string; source?: string }} x */
function slimItem(x) {
  const out = { id: x.id };
  if (x.img) out.img = x.img;
  if (x.page) out.page = x.page;
  if (x.source) out.source = x.source;
  return out;
}

/** @param {{ built: string; portrait: any[]; landscape: any[] }} full */
export function toSlimPool(full) {
  return {
    built: full.built,
    portrait: full.portrait.map(slimItem),
    landscape: full.landscape.map(slimItem),
  };
}
