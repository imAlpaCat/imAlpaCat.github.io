// 自动生成 /robots.txt，站点地图地址始终与 astro.config.mjs 的 site + base 保持一致。
import type { APIRoute } from 'astro';
import { url } from '../lib/url';

export const GET: APIRoute = ({ site }) => {
  const sitemap = site ? new URL(url('sitemap-index.xml'), site).href : url('sitemap-index.xml');
  const body = ['User-agent: *', 'Allow: /', '', `Sitemap: ${sitemap}`, ''].join('\n');
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
