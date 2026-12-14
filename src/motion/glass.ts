import { $, mqReduce, root } from './env';

export function initGlass() {
  /* ---------- 液态玻璃的透镜（只在 Chrome / Edge 上开） ----------
   每块玻璃生成一张位移图：红通道存横向、绿通道存纵向的偏移（128 = 不动）。
   离边缘 14px 以内的像素朝玻璃中心方向偏，越靠边偏得越多（平滑的二次曲线），中间不动——效果就是边缘一圈像凸透镜一样把内容往里弯。
   红绿蓝三个通道用略有差别的偏移量各做一次再合起来，边缘会有一丝几乎察觉不到的色散。 */
  {
    const chromium = !!(
      navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }
    ).userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
    if (chromium && CSS.supports('backdrop-filter', 'blur(1px)')) {
      root.classList.add('lg');
      const NS = 'http://www.w3.org/2000/svg',
        svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
      document.body.prepend(svg);
      const S = 42,
        BEZEL = 14,
        els = [['nav', $('.nav')] as const, ['mono', $('.mono')] as const, ['theme', $('#theme')] as const];
      let disps: SVGFEDisplacementMapElement[] = [],
        k = 0,
        kT = 0,
        raf = 0;
      const mapURL = (w: number, h: number, r: number, B: number) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const x = c.getContext('2d')!,
          im = x.createImageData(w, h),
          d = im.data;
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++) {
            const px = i + 0.5,
              py = j + 0.5,
              cx = Math.min(Math.max(px, r), w - r),
              cy = Math.min(Math.max(py, r), h - r),
              vx = cx - px,
              vy = cy - py,
              l = Math.hypot(vx, vy),
              o = (j * w + i) * 4;
            let dx = 0,
              dy = 0;
            if (l > 0) {
              const t = Math.max(0, Math.min(1, 1 - (r - l) / B)),
                f = t * t * (1.6 - 0.6 * t); /* 越靠边越陡，像凸透镜的边缘 */
              dx = (vx / l) * f;
              dy = (vy / l) * f;
            }
            d[o] = 128 + dx * 127;
            d[o + 1] = 128 + dy * 127;
            d[o + 2] = 128;
            d[o + 3] = 255;
          }
        x.putImageData(im, 0, 0);
        return c.toDataURL();
      };
      const chan = (n: number, sc: number) => {
        const m = ['1 0 0 0 0', '0 1 0 0 0', '0 0 1 0 0'].map((row, i) => (i === n ? row : '0 0 0 0 0')).join(' ');
        return `<feDisplacementMap in="SourceGraphic" in2="m" scale="0" data-s="${sc}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" type="matrix" values="${m} 0 0 0 1 0" result="c${n}"/>`;
      };
      function build() {
        let defs = '';
        for (const [id, el] of els) {
          const b = el.getBoundingClientRect(),
            w = Math.round(b.width),
            h = Math.round(b.height);
          if (!w || !h) continue;
          const r = Math.min(h / 2, w / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2),
            B = Math.min(BEZEL, Math.min(w, h) * 0.36);
          defs += `<filter id="lg-${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage href="${mapURL(w, h, r, B)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
        ${chan(0, S)}${chan(1, S * 1.05)}${chan(2, S * 1.1)}
        <feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen" result="rgb"/><feGaussianBlur in="rgb" stdDeviation="2.2"/></filter>`;
          el.style.setProperty('--lgf', `url(#lg-${id})`);
        }
        svg.innerHTML = `<defs>${defs}</defs>`;
        disps = [...svg.querySelectorAll<SVGFEDisplacementMapElement>('feDisplacementMap')];
        apply();
      }
      const apply = () => {
        for (const d of disps) d.setAttribute('scale', (Number(d.dataset.s) * k).toFixed(2));
      };
      // “凝结”：滚下去时折射强度从 0 长到满，滚回顶部时反过来
      const tick = () => {
        raf = 0;
        k += (kT - k) * (mqReduce.matches ? 1 : 0.14);
        if (Math.abs(kT - k) < 0.01) k = kT;
        apply();
        if (k !== kT) raf = requestAnimationFrame(tick);
      };
      const sync = () => {
        kT = root.classList.contains('lifted') ? 1 : 0;
        if (!raf) raf = requestAnimationFrame(tick);
      };
      new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
      let rt: ReturnType<typeof setTimeout> | undefined;
      addEventListener('resize', () => {
        clearTimeout(rt);
        rt = setTimeout(build, 150);
      });
      build();
      document.fonts.ready.then(build);
      sync();
    }
    // 亮边朝着鼠标：算出鼠标相对每块玻璃中心的方向，渐变从那一侧开始最亮
    let lr = 0,
      lx = 0,
      ly = 0;
    const glassEls = [$('.nav'), $('.mono'), $('#theme')];
    addEventListener(
      'pointermove',
      (e) => {
        lx = e.clientX;
        ly = e.clientY;
        if (lr || !root.classList.contains('lifted')) return;
        lr = requestAnimationFrame(() => {
          lr = 0;
          for (const el of glassEls) {
            const b = el.getBoundingClientRect(),
              dx = b.left + b.width / 2 - lx,
              dy = b.top + b.height / 2 - ly;
            el.style.setProperty('--la', `${(Math.atan2(dx, -dy) * 180) / Math.PI}deg`);
            // 鼠标到玻璃外框的距离；90px 以内开始被吸，越近吸得越多（最多 3px），并朝鼠标方向拉长一点
            const ox = Math.max(b.left - lx, 0, lx - b.right),
              oy = Math.max(b.top - ly, 0, ly - b.bottom),
              d = Math.hypot(ox, oy),
              pull = mqReduce.matches ? 0 : Math.max(0, 1 - d / 90) ** 2,
              l = Math.hypot(dx, dy) || 1;
            const ux = -dx / l,
              uy = -dy / l;
            el.style.setProperty('--ex', `${(ux * pull * 3).toFixed(2)}px`);
            el.style.setProperty('--ey', `${(uy * pull * 3).toFixed(2)}px`);
            el.style.setProperty('--sx', (1 + Math.abs(ux) * pull * 0.05).toFixed(3));
            el.style.setProperty('--sy', (1 + Math.abs(uy) * pull * 0.05).toFixed(3));
          }
        });
      },
      { passive: true },
    );
  }
}
