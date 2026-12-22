// 构建时查出首图，直接写进 HTML：浏览器读到页面就开始下载，不用等脚本和图池清单。
import fs from 'node:fs';
import path from 'node:path';
import { site } from '../site.config';
import type { PoolItem } from './credit';

/** 没有指定首图时返回 undefined，页面仍由脚本随机抽一张。编号不在图池里直接让构建失败。 */
export function firstPortrait(): PoolItem | undefined {
  const { mode, poolUrl, firstId } = site.portrait;
  if (mode !== 'pool' || !firstId) return;
  const pool = JSON.parse(fs.readFileSync(path.resolve('public', poolUrl), 'utf8')) as { portrait: PoolItem[] };
  const item = pool.portrait.find((x) => x.id === firstId);
  if (!item?.img) throw new Error(`首图 ${firstId} 不在 ${poolUrl} 的竖图里，请运行 npm run pick 重新选一张`);
  return item;
}
