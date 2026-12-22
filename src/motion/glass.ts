import { $, mqReduce, root } from './env';
import { bezelDisplacement, elasticPull, encodeDisplacement } from './glass-math';
import { initGlassTone } from './glass-tone';
import { follow, loop } from './loop';

/** 识别 Chromium 内核：优先 User-Agent Client Hints，非 HTTPS 局域网环境回退到 UA 特征（排除 Safari/iOS WebKit/Firefox）。 */
function isChromiumEngine(): boolean {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  if (brands?.length) return brands.some((b) => /Chromium/i.test(b.brand));
  const ua = navigator.userAgent;
  return /(Chrome|Chromium|Edg)\//i.test(ua) && !/(Firefox|Seamonkey|CriOS|EdgiOS|FxiOS)/i.test(ua);
}

/** 哪种真折射可用：Chromium 的背景滤镜、Firefox 的页面镜像，或都不行。 */
export function glassEngine(): 'chromium' | 'moz' | null {
  if (isChromiumEngine() && CSS.supports('backdrop-filter', 'blur(1px)')) return 'chromium';
  if (
    document.getElementById('page') &&
    CSS.supports('background-image', '-moz-element(#page)') &&
    CSS.supports('filter', 'url(#lg-nav)')
  )
    return 'moz';
  return null;
}

export function initGlass() {
  /* ---------- 液态玻璃的透镜（三级渐进） ----------
   - Tier 1（Chromium，.lg）：原生 backdrop-filter: url(#lg-*) + SVG 凸透镜位移与微色散；
   - Tier 2（Firefox，.lg-ff）：-moz-element(#page) 实时镜像正文 + 普通 filter: url(#lg-*)；顶部未浮起时休眠；
   - Tier 3（Safari 等其余浏览器）：topbar.css 里的清透低模糊 + 厚度切面高光兜底。 */
  const engine = glassEngine();
  const nativeBackdrop = engine === 'chromium';
  const pageEl = document.getElementById('page');
  const mozElement = engine === 'moz';

  const els = [['nav', $('.nav')] as const, ['mono', $('.mono')] as const, ['controls', $('.controls')] as const];
  const glassEls = els.map(([, el]) => el);

  let lr = 0;
  let lx = 0;
  let ly = 0;
  const resetElastic = () => {
    if (lr) {
      cancelAnimationFrame(lr);
      lr = 0;
    }
    for (const el of glassEls) {
      el.style.removeProperty('--ex');
      el.style.removeProperty('--sx');
    }
  };
  let onLiftedChange = (_lifted: boolean) => {};

  if (nativeBackdrop || mozElement) {
    root.classList.add(nativeBackdrop ? 'lg' : 'lg-ff');
    if (mozElement) root.style.setProperty('--lg-src', '-moz-element(#page)');
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.prepend(svg);

    const S = 76;
    const BEZEL = 22;
    /** 位移图按 2 倍像素画：没有模糊遮掩，粗一点就能看到锯齿 */
    const MAP = 2;
    const ffItems = mozElement
      ? els.map(([, el]) => {
          const clip = document.createElement('span');
          clip.className = 'lg-clip';
          clip.setAttribute('aria-hidden', 'true');
          clip.hidden = true;
          const feed = document.createElement('span');
          feed.className = 'lg-feed';
          clip.appendChild(feed);
          el.prepend(clip);
          return { el, clip, feed, bx: 0, by: 0, visible: false };
        })
      : [];

    let disps: SVGFEDisplacementMapElement[] = [];
    let k = 0;
    let kT = 0;

    const mapURL = (w: number, h: number, r: number, B: number) => {
      const c = document.createElement('canvas');
      c.width = w * MAP;
      c.height = h * MAP;
      const x = c.getContext('2d')!;
      const im = x.createImageData(c.width, c.height);
      const d = im.data;
      for (let j = 0; j < c.height; j++) {
        for (let i = 0; i < c.width; i++) {
          const [dx, dy] = bezelDisplacement((i + 0.5) / MAP, (j + 0.5) / MAP, w, h, r, B);
          const [rx, gy] = encodeDisplacement(dx, dy);
          const o = (j * c.width + i) * 4;
          d[o] = rx;
          d[o + 1] = gy;
          d[o + 2] = 128;
          d[o + 3] = 255;
        }
      }
      x.putImageData(im, 0, 0);
      return c.toDataURL();
    };

    const chan = (n: number, sc: number) => {
      const m = ['1 0 0 0 0', '0 1 0 0 0', '0 0 1 0 0'].map((row, i) => (i === n ? row : '0 0 0 0 0')).join(' ');
      return `<feDisplacementMap in="SourceGraphic" in2="m" scale="0" data-s="${sc}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" type="matrix" values="${m} 0 0 0 1 0" result="c${n}"/>`;
    };

    // 缓存 #page 相对每块玻璃的静态基准偏移，滚动时只做纯减法，不触发布局重排
    const measure = () => {
      if (!pageEl || !ffItems.length) return;
      const pr = pageEl.getBoundingClientRect();
      const sy = scrollY;
      const rects = ffItems.map((item) => item.el.getBoundingClientRect());
      ffItems.forEach((item, idx) => {
        const b = rects[idx];
        item.visible = b.width > 0 && b.height > 0;
        if (!item.visible) {
          item.clip.hidden = true;
          return;
        }
        item.bx = pr.left - b.left;
        item.by = pr.top + sy - b.top;
        item.feed.style.setProperty('--fx', `${item.bx.toFixed(2)}px`);
      });
    };

    const syncPos = () => {
      if (!ffItems.length) return;
      const sy = scrollY;
      for (const item of ffItems) {
        if (!item.visible || item.clip.hidden) continue;
        item.feed.style.setProperty('--fy', `${(item.by - sy).toFixed(2)}px`);
      }
    };

    const syncSleep = () => {
      if (!ffItems.length) return;
      const active = kT > 0 || k > 0;
      for (const item of ffItems) item.clip.hidden = !(active && item.visible);
      if (active) syncPos();
    };

    const blurEdge = mozElement ? ' edgeMode="duplicate"' : '';
    const apply = () => {
      for (const d of disps) d.setAttribute('scale', (Number(d.dataset.s) * k).toFixed(2));
    };
    function build() {
      let defs = '';
      for (const [id, el] of els) {
        const b = el.getBoundingClientRect();
        const w = Math.round(b.width);
        const h = Math.round(b.height);
        if (!w || !h) continue;
        const r = Math.min(h / 2, w / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || h / 2);
        const B = Math.min(BEZEL, Math.min(w, h) / 2);
        defs += `<filter id="lg-${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
        <feImage href="${mapURL(w, h, r, B)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
        ${chan(0, S)}${chan(1, S * 1.025)}${chan(2, S * 1.05)}
        <feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen" result="rgb"/>
<feGaussianBlur in="rgb" stdDeviation="0.3"${blurEdge}/><feColorMatrix type="saturate" values="1.3"/></filter>`;
        el.style.setProperty('--lgf', `url(#lg-${id})`);
      }
      svg.innerHTML = `<defs>${defs}</defs>`;
      disps = [...svg.querySelectorAll<SVGFEDisplacementMapElement>('feDisplacementMap')];
      apply();
      measure();
      syncSleep();
    }

    // “凝结”：滚下去时折射强度从 0 长到满，滚回顶部时反过来
    const wake = loop((_, dt) => {
      k += (kT - k) * (mqReduce.matches ? 1 : follow(0.14, dt));
      if (Math.abs(kT - k) < 0.01) k = kT;
      apply();
      if (k === 0 && kT === 0) syncSleep();
      return k !== kT;
    });

    onLiftedChange = (lifted: boolean) => {
      kT = lifted ? 1 : 0;
      if (lifted) measure();
      syncSleep();
      wake();
    };
    if (mozElement) addEventListener('scroll', syncPos, { passive: true });
    let rt: ReturnType<typeof setTimeout> | undefined;
    addEventListener('resize', () => {
      measure();
      syncPos();
      clearTimeout(rt);
      rt = setTimeout(build, 150);
    });
    build();
    document.fonts.ready.then(build);
  }

  // 三档共用 lifted 状态监听：滚回页顶时（含 Tier 3）统一清理弹性变形，并同步透镜凝结
  const refreshTone = initGlassTone(glassEls);
  let lastLifted: boolean | null = null;
  const syncLifted = () => {
    const lifted = root.classList.contains('lifted');
    if (lifted === lastLifted) return;
    lastLifted = lifted;
    if (!lifted) resetElastic();
    onLiftedChange(lifted);
    refreshTone();
  };
  new MutationObserver(syncLifted).observe(root, { attributes: true, attributeFilter: ['class'] });
  syncLifted();

  // 亮边朝着鼠标与弹性吸引：先批量读布局再批量写样式，避免循环内交替读写触发同步回流
  addEventListener(
    'pointermove',
    (e) => {
      lx = e.clientX;
      ly = e.clientY;
      if (lr || !root.classList.contains('lifted')) return;
      lr = requestAnimationFrame(() => {
        lr = 0;
        if (!root.classList.contains('lifted')) return;
        const rects = glassEls.map((el) => el.getBoundingClientRect());
        const reduce = mqReduce.matches;
        glassEls.forEach((el, idx) => {
          const b = rects[idx];
          if (!b.width || !b.height) return;
          const p = elasticPull(lx, ly, b, reduce);
          el.style.setProperty('--la', `${p.angleDeg}deg`);
          el.style.setProperty('--ex', `${p.ex.toFixed(2)}px`);
          el.style.setProperty('--sx', p.sx.toFixed(3));
        });
      });
    },
    { passive: true },
  );
  root.addEventListener('mouseleave', resetElastic);
  addEventListener('blur', resetElastic);
}
