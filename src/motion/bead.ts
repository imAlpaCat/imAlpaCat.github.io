import { mqReduce, root } from './env';
import { glassEngine } from './glass';
import { bezelDisplacement, encodeDisplacement } from './glass-math';

const NS = 'http://www.w3.org/2000/svg';
const MAP = 3;
const BEND = 30;
const BEZEL = 14;

export interface Bead {
  /** 珠子本身，也是按住拖动的把手 */
  el: HTMLElement;
  /** 画一帧：x / width 相对导航条；held 按住程度，flow 流动程度，off 偏离栏目中心的程度（都是 0..1，held 可略微过冲） */
  paint(x: number, width: number, held: number, flow: number, off: number): void;
  /** 导航条自己横向滑动了，跟着挪 */
  follow(): void;
  /** 导航项或尺寸变了，重新量一遍 */
  sync(): void;
  /** Firefox 里玻璃珠自带放大，其他浏览器要放大原来的字 */
  magnifiesItself: boolean;
}

/**
 * 选中滑块上的玻璃珠，盖在导航文字上面，把底下的字、玻璃和画面一起折弯。
 * Chromium 直接折射身后的画面；Firefox 不支持，就在珠子里照原位再摆一份画面和文字来折射；
 * 其余浏览器只有高光，没有折射。
 */
export function initBead(nav: HTMLElement): Bead {
  const engine = glassEngine();
  const span = (name: string, parent: Element) => {
    const s = document.createElement('span');
    s.className = name;
    parent.append(s);
    return s;
  };
  const bead = document.createElement('span');
  bead.className = 'bead';
  bead.setAttribute('aria-hidden', 'true');
  nav.after(bead);
  root.classList.add('has-bead');

  // 位移图分三段：两端的半圆固定，中段随宽度拉长，珠子变形时边缘弧度不走样
  let height = 0;
  let pieces: SVGFEImageElement[] = [];
  let filter: SVGFilterElement | null = null;
  let disps: SVGFEDisplacementMapElement[] = [];
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.prepend(svg);

  const slice = (from: number, w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * MAP));
    c.height = h * MAP;
    const g = c.getContext('2d')!;
    const im = g.createImageData(c.width, c.height);
    for (let j = 0; j < c.height; j++) {
      for (let i = 0; i < c.width; i++) {
        const [dx, dy] = bezelDisplacement(from + (i + 0.5) / MAP, (j + 0.5) / MAP, h + 2, h, h / 2, BEZEL);
        const [r, gr] = encodeDisplacement(dx, dy);
        im.data.set([r, gr, 128, 255], (j * c.width + i) * 4);
      }
    }
    g.putImageData(im, 0, 0);
    return c.toDataURL();
  };
  function build(h: number) {
    height = h;
    const image = (href: string, n: number) =>
      `<feImage href="${href}" x="0" y="0" width="${h / 2}" height="${h}" preserveAspectRatio="none" result="p${n}"/>`;
    const chan = (n: number, more: number) => {
      const m = ['1 0 0 0 0', '0 1 0 0 0', '0 0 1 0 0'].map((row, i) => (i === n ? row : '0 0 0 0 0')).join(' ');
      return `<feDisplacementMap in="SourceGraphic" in2="m" scale="0" data-s="${BEND * more}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" type="matrix" values="${m} 0 0 0 1 0" result="c${n}"/>`;
    };
    svg.innerHTML = `<defs><filter id="lg-bead" x="0" y="0" width="${h}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
${image(slice(0, h / 2, h), 0)}${image(slice(h / 2 + 0.5, 1 / MAP, h), 1)}${image(slice(h / 2 + 2, h / 2, h), 2)}
<feMerge result="m"><feMergeNode in="p1"/><feMergeNode in="p0"/><feMergeNode in="p2"/></feMerge>
${chan(0, 1)}${chan(1, 1.05)}${chan(2, 1.1)}
<feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen"/></filter></defs>`;
    filter = svg.querySelector('filter');
    pieces = [...svg.querySelectorAll('feImage')];
    disps = [...svg.querySelectorAll('feDisplacementMap')];
  }

  // Firefox：珠子里照原位摆一份画面、薄纱和文字
  const moz = engine === 'moz';
  const lens = moz ? span('bead-lens', bead) : null;
  const back = lens && span('bead-world', lens);
  const feed = back && span('bead-feed', back);
  const veil = back && span('lg-veil', back);
  const tint = back && span('lg-tint', back);
  const cloak = back && span('lg-cloak', back);
  if (lens) span('bead-fill', lens);
  const front = lens && span('bead-world', lens);
  let page = { x: 0, y: 0 };
  let left = 0;
  let last = [0, 0, 0, 0, 0] as [number, number, number, number, number];
  const links = () => [...nav.querySelectorAll<HTMLElement>(':scope > a')];
  const mirror = () => {
    const list = links();
    bead.classList.toggle(
      'over',
      list.some((a) => a.hasAttribute('aria-current') && a.hasAttribute('data-ink')),
    );
    if (!front) return;
    for (const layer of [veil!, tint!, cloak!])
      layer.style.cssText = nav.querySelector<HTMLElement>(`:scope > .${layer.className}`)?.style.cssText ?? '';
    list.forEach((a, i) => {
      const copy = front.children[i] as HTMLElement | undefined;
      if (!copy) return;
      for (const name of ['data-ink', 'data-cut', 'aria-current']) {
        const v = a.getAttribute(name);
        const key = name === 'aria-current' ? 'data-current' : name;
        if (v === null) copy.removeAttribute(key);
        else if (copy.getAttribute(key) !== v) copy.setAttribute(key, v);
      }
      copy.style.setProperty('--cut', a.style.getPropertyValue('--cut'));
    });
  };
  const watch = new MutationObserver(mirror);

  const placeFeed = () =>
    feed?.style.setProperty('background-position', `${page.x}px ${(page.y - scrollY).toFixed(2)}px`);

  function sync() {
    const n = nav.getBoundingClientRect();
    if (!n.width) return;
    const list = links();
    const h = list[0]?.offsetHeight ?? 0;
    left = nav.offsetLeft;
    if (h && h !== height && engine) build(h);
    bead.style.height = `${h}px`;
    bead.style.setProperty('--top', `${nav.offsetTop + (list[0]?.offsetTop ?? 0)}px`);
    watch.disconnect();
    for (const a of list)
      watch.observe(a, { attributes: true, attributeFilter: ['data-ink', 'data-cut', 'aria-current'] });
    if (front && lens) {
      const p = document.getElementById('page')!.getBoundingClientRect();
      page = { x: p.left - n.left, y: p.top + scrollY - n.top };
      for (const w of [back!, front]) {
        w.style.width = `${n.width}px`;
        w.style.height = `${n.height}px`;
        w.style.top = `${-(list[0]?.offsetTop ?? 0)}px`;
      }
      front.replaceChildren(
        ...list.map((a) => {
          const s = document.createElement('span');
          s.className = 'bead-label';
          const c = getComputedStyle(a);
          s.style.cssText = `left:${a.offsetLeft}px;top:${a.offsetTop}px;width:${a.offsetWidth}px;height:${h}px;font:${c.font};letter-spacing:${c.letterSpacing}`;
          s.append(...[...a.childNodes].map((node) => node.cloneNode(true)));
          return s;
        }),
      );
      for (const layer of nav.querySelectorAll(':scope > :is(.lg-veil, .lg-tint, .lg-cloak)')) {
        watch.observe(layer, { attributes: true, attributeFilter: ['style'] });
      }
      placeFeed();
    }
    mirror();
    paint(...last);
  }

  function paint(x: number, width: number, held: number, flow: number, off: number) {
    last = [x, width, held, flow, off];
    const m = Math.min(1, Math.max(held, flow));
    const at = left + x - nav.scrollLeft;
    bead.style.width = `${width.toFixed(2)}px`;
    bead.style.translate = `${at.toFixed(2)}px 0`;
    bead.style.scale = (1 + 0.26 * held + 0.1 * flow * (1 - Math.min(1, held))).toFixed(4);
    bead.style.setProperty('--m', m.toFixed(3));
    nav.style.setProperty('--m', m.toFixed(3));
    if (back && front) back.style.left = front.style.left = `${(-x + nav.scrollLeft).toFixed(2)}px`;
    if (!filter) return;
    const w = Math.max(height, Math.round(width));
    if (filter.getAttribute('width') !== String(w)) {
      filter.setAttribute('width', String(w));
      pieces[1].setAttribute('x', String(height / 2));
      pieces[1].setAttribute('width', String(Math.max(0.01, w - height)));
      pieces[2].setAttribute('x', String(w - height / 2));
    }
    // 正对着一个栏目时折射轻一些，不把字的碎边卷到玻璃边缘；滑到两个字之间再加满
    const k = (mqReduce.matches ? 0.34 : 0.34 + 0.66 * Math.max(flow, off)).toFixed(3);
    for (const d of disps) {
      const s = (Number(d.dataset.s) * Number(k)).toFixed(2);
      if (d.getAttribute('scale') !== s) d.setAttribute('scale', s);
    }
  }

  if (moz) addEventListener('scroll', placeFeed, { passive: true });
  return { el: bead, paint, follow: () => paint(...last), sync, magnifiesItself: moz };
}
