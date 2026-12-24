// 积雪引擎：雪花飘落 → 积在文字的上沿 → 鼠标 / 手指划过时拂落。
// 每个「雪檐」(ledge) 自带一块小 canvas，跟着文字一起滚动和缩放；
// 飘着的雪花和拂落的雪粉画在全屏 canvas 上。

const STEP = 2; // 每隔 2px 记录一个积雪高度
const PAD = 6; // 小 canvas 左右留白

export interface LedgeOptions {
  maxDepth: number; // 最厚能积多少 px
  initial: number; // 打开页面时已有的积雪，0~1
  perLetter?: boolean; // 大字用：雪分别积在每个字母上，而不是连成一片
  flat?: boolean; // 平顶用（礼盒盖子）：雪积在元素上沿，不看文字
}

interface Ledge extends LedgeOptions {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  pageX: number; // 左上角在整页里的位置（不含呼吸缩放）
  pageY: number;
  base: Float32Array; // 每列文字的上沿 y
  snow: Float32Array; // 每列积雪高度
  cap: Float32Array; // 每列高度上限
  ready: boolean;
  dirty: boolean;
  quietUntil: number; // 刚拂过的地方先别急着积雪
}

interface Flake { x: number; y: number; r: number; vy: number; wind: number; phase: number }
interface Powder { x: number; y: number; r: number; vx: number; vy: number; life: number; ttl: number }

const ledges = new Set<Ledge>();
let flakes: Flake[] = [];
let powder: Powder[] = [];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// 把文字画到离屏 canvas 上，找出每一列笔画的最高点
function traceTop(l: Ledge, scale: number) {
  const n = l.base.length;
  if (l.flat) {
    // l.base 默认就是 0，即元素上沿；两端薄、中间厚
    for (let i = 0; i < n; i++) {
      const edge = Math.min(i * STEP - PAD, l.w + PAD - i * STEP) - 2;
      l.cap[i] = edge < 0 ? 0 : Math.min(l.maxDepth, edge * 0.7);
    }
    return;
  }
  const walker = document.createTreeWalker(l.el, NodeFilter.SHOW_TEXT);
  const node = walker.nextNode();
  const fallback = l.h * 0.25;
  l.base.fill(fallback);
  if (!node?.textContent) return;

  const range = document.createRange();
  range.selectNodeContents(node);
  const tr = range.getBoundingClientRect();
  const er = l.el.getBoundingClientRect();
  const tx = (tr.left - er.left) / scale;
  const ty = (tr.top - er.top) / scale;

  const cs = getComputedStyle(node.parentElement!);
  const off = document.createElement('canvas');
  off.width = Math.ceil(l.w) + PAD * 2;
  off.height = Math.ceil(l.h * 1.4);
  const ctx = off.getContext('2d', { willReadFrequently: true })!;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if ('letterSpacing' in ctx && cs.letterSpacing !== 'normal') (ctx as any).letterSpacing = cs.letterSpacing;
  const ascent = ctx.measureText(node.textContent).fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.9;
  ctx.fillText(node.textContent, tx + PAD, ty + ascent);

  const { data, width, height } = ctx.getImageData(0, 0, off.width, off.height);
  const raw = new Float32Array(n).fill(Infinity);
  let highest = Infinity;
  for (let i = 0; i < n; i++) {
    for (let x = i * STEP; x < Math.min(width, (i + 1) * STEP); x++) {
      for (let y = 0; y < height; y++) {
        if (data[(y * width + x) * 4 + 3] > 90) {
          raw[i] = Math.min(raw[i], y);
          break;
        }
      }
    }
    highest = Math.min(highest, raw[i]);
  }
  if (!isFinite(highest)) return;

  const em = parseFloat(cs.fontSize);
  if (l.perLetter) {
    capEachLetter(l, raw, highest + em * 0.55, letterEdges(ctx, node.textContent, tx + PAD));
    return;
  }

  // 雪会搭在笔画之间：取附近最高点，再抹平
  const reach = Math.max(1, Math.round((em * 0.12) / STEP));
  const lowest = highest + em * 0.12; // 别陷太深，否则「一」会被埋掉
  const bridged = raw.map((_, i) => {
    let m = Infinity;
    for (let k = -reach; k <= reach; k++) m = Math.min(m, raw[i + k] ?? Infinity);
    return Math.min(m, lowest);
  });
  for (let i = 0; i < n; i++) {
    let s = 0, c = 0;
    for (let k = -reach; k <= reach; k++) {
      const v = bridged[i + k];
      if (v !== undefined) { s += v; c++; }
    }
    l.base[i] = Math.min(s / c, raw[i]) - 1.5; // 雪只搭在笔画上面，不盖住字
  }

  // 两端薄、中间厚；没有笔画的地方不积雪
  let first = raw.findIndex(isFinite), last = n - 1;
  while (last > 0 && !isFinite(raw[last])) last--;
  first = Math.max(0, first);
  const seed = Math.random() * 100; // 有厚有薄，偶尔露出一段没雪的字
  for (let i = 0; i < n; i++) {
    const edge = Math.min(i - first, last - i) * STEP;
    const patch = clamp(0.5 + 0.45 * Math.sin(i * 0.11 + seed) + 0.3 * Math.sin(i * 0.27 + seed * 2), 0, 1);
    l.cap[i] = edge < 0 ? 0 : Math.min(l.maxDepth * patch, edge * 0.7);
  }
}

// 每个字母起点所在的列
function letterEdges(ctx: CanvasRenderingContext2D, text: string, x: number) {
  const edges = new Set<number>();
  for (let i = 1; i < text.length; i++) {
    edges.add(Math.round((x + ctx.measureText(text.slice(0, i)).width) / STEP));
  }
  return edges;
}

// 把轮廓切成一个个「台面」（字母顶、衬线、弧顶），每个台面各自堆成圆润的小雪包
function capEachLetter(l: Ledge, raw: Float32Array, lowest: number, edges: Set<number>) {
  const n = raw.length;
  const holds = (i: number) => i >= 0 && i < n && raw[i] <= lowest;
  for (let i = 0; i < n; i++) {
    if (!holds(i)) continue;
    let j = i;
    // 坡太陡（每 2px 落差超过 3px）或到了下一个字母，就断开
    while (holds(j + 1) && !edges.has(j + 1) && Math.abs(raw[j + 1] - raw[j]) <= 3) j++;
    const half = ((j - i) * STEP) / 2;
    const depth = Math.min(l.maxDepth, half * 0.75);
    for (let k = i; k <= j; k++) {
      l.base[k] = raw[k];
      const t = half ? ((k - i) * STEP - half) / half : 1; // -1 ~ 1
      l.cap[k] = half < 3 ? 0 : depth * Math.pow(1 - Math.abs(t) ** 2.6, 0.6);
    }
    i = j;
  }
}

// 雪的颜色跟着 index.css 里的配色走
const tint = { flake: '#ffffff', top: '#ffffff', shade: '#d5e2f0' };
function readTint() {
  const cs = getComputedStyle(document.documentElement);
  tint.flake = cs.getPropertyValue('--flake').trim() || tint.flake;
  tint.top = cs.getPropertyValue('--snow-top').trim() || tint.top;
  tint.shade = cs.getPropertyValue('--snow-shade').trim() || tint.shade;
}

// 切换配色后，让已有的积雪换个颜色重画
export function retintSnow() {
  readTint();
  ledges.forEach((l) => { l.dirty = true; });
}

function measure(l: Ledge) {
  const w = l.el.offsetWidth, h = l.el.offsetHeight;
  if (!w || !h) return;
  const r = l.el.getBoundingClientRect();
  const scale = r.width / w || 1;
  const oldSnow = l.snow, wasReady = l.ready;
  l.w = w;
  l.h = h;
  l.pageX = r.left + r.width / 2 - w / 2 + window.scrollX;
  l.pageY = r.top + r.height / 2 - h / 2 + window.scrollY;

  const n = Math.ceil((w + PAD * 2) / STEP);
  l.base = new Float32Array(n);
  l.cap = new Float32Array(n);
  traceTop(l, scale);
  l.snow = new Float32Array(n);
  const seed = Math.random() * 100;
  for (let i = 0; i < n; i++) {
    const wave = 0.75 + 0.25 * Math.sin(i * 0.13 + seed) + 0.12 * Math.sin(i * 0.37 + seed * 2);
    const v = wasReady
      ? oldSnow[Math.min(oldSnow.length - 1, Math.floor((i / n) * oldSnow.length))]
      : l.cap[i] * l.initial * wave;
    l.snow[i] = clamp(v, 0, l.cap[i]);
  }

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const top = l.maxDepth + 4;
  l.canvas.width = Math.ceil((w + PAD * 2) * dpr);
  l.canvas.height = Math.ceil((h + top) * dpr);
  Object.assign(l.canvas.style, {
    left: `${-PAD}px`, top: `${-top}px`, width: `${w + PAD * 2}px`, height: `${h + top}px`,
  });
  l.ready = true;
  l.dirty = true;
}

function drawLedge(l: Ledge) {
  l.dirty = false;
  const ctx = l.canvas.getContext('2d');
  if (!ctx) return;
  const dpr = l.canvas.width / (l.w + PAD * 2);
  const top = l.maxDepth + 4;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, l.w + PAD * 2, l.h + top);
  ctx.translate(0, top);

  const n = l.snow.length;
  const g = ctx.createLinearGradient(0, -l.maxDepth, 0, l.h * 0.5);
  g.addColorStop(0, tint.top);
  g.addColorStop(1, tint.shade);
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(190,215,245,0.45)';
  ctx.shadowBlur = 3 * dpr;

  const surf = (i: number) => {
    const a = l.snow[Math.max(0, i - 1)], b = l.snow[i], c = l.snow[Math.min(n - 1, i + 1)];
    return l.base[i] - (a + 2 * b + c) / 4;
  };
  for (let i = 0; i < n; i++) {
    if (l.snow[i] < 0.35) continue;
    let j = i;
    while (j + 1 < n && l.snow[j + 1] >= 0.35) j++;
    ctx.beginPath();
    ctx.moveTo(i * STEP - 1, l.base[i] + 1);
    for (let k = i; k <= j; k++) ctx.lineTo(k * STEP + STEP / 2, surf(k));
    ctx.lineTo((j + 1) * STEP + 1, l.base[j] + 1);
    for (let k = j; k >= i; k--) ctx.lineTo(k * STEP + STEP / 2, l.base[k] + 1.2);
    ctx.closePath();
    ctx.fill();
    i = j;
  }
}

function deposit(l: Ledge, col: number, amount: number, spread: number) {
  for (let k = -spread * 2; k <= spread * 2; k++) {
    const i = col + k;
    if (i < 0 || i >= l.snow.length) continue;
    l.snow[i] = Math.min(l.cap[i], l.snow[i] + amount * Math.exp((-k * k) / (spread * spread)));
  }
  l.dirty = true;
}

function brush(x0: number, y0: number, x1: number, y1: number, radius: number) {
  const now = performance.now();
  const dx = clamp(x1 - x0, -60, 60), dy = clamp(y1 - y0, -60, 60);
  const left = Math.min(x0, x1) - radius, right = Math.max(x0, x1) + radius;
  const up = Math.min(y0, y1), down = Math.max(y0, y1);

  ledges.forEach((l) => {
    if (!l.ready) return;
    const lx = l.pageX - window.scrollX, ly = l.pageY - window.scrollY;
    if (right < lx - 20 || left > lx + l.w + 20) return;
    if (down < ly - l.maxDepth - 14 || up > ly + l.h + 6) return;

    const r = l.el.getBoundingClientRect(); // 用当下的真实位置（含呼吸缩放）
    const s = r.width / l.w || 1;
    let removed = 0;
    for (let i = 0; i < l.snow.length; i++) {
      if (l.snow[i] < 0.05) continue;
      const sx = r.left + (i * STEP - PAD) * s;
      if (sx < left || sx > right) continue;
      const nearest = clamp(sx, Math.min(x0, x1), Math.max(x0, x1));
      const d = Math.abs(sx - nearest) / radius;
      const take = l.snow[i] * clamp(1.25 - d * d * 1.25, 0, 1);
      if (take < 0.05) continue;
      l.snow[i] -= take;
      if (l.snow[i] < 0.4) l.snow[i] = 0;
      removed += take;
      if (powder.length < 500 && Math.random() < take * 0.14) {
        powder.push({
          x: sx,
          y: r.top + (l.base[i] - Math.random() * take) * s,
          r: 0.8 + Math.random() * 2.2,
          vx: dx * (0.03 + Math.random() * 0.09) + (Math.random() - 0.5) * 1.4,
          vy: Math.min(0, dy * 0.05) - Math.random() * 1.8,
          life: 0,
          ttl: 50 + Math.random() * 50,
        });
      }
    }
    if (removed > 0) {
      l.quietUntil = now + 5000;
      l.dirty = true;
    }
  });
}

export function registerLedge(el: HTMLElement, canvas: HTMLCanvasElement, opts: LedgeOptions) {
  const l: Ledge = {
    ...opts, el, canvas, w: 0, h: 0, pageX: 0, pageY: 0,
    base: new Float32Array(0), snow: new Float32Array(0), cap: new Float32Array(0),
    ready: false, dirty: false, quietUntil: 0,
  };
  ledges.add(l);
  needsMeasure = true;
  return () => { ledges.delete(l); };
}

let needsMeasure = true;

export function startSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, raf = 0, last = performance.now(), stopped = false;
  let fontsReady = false;

  const newFlake = (y: number): Flake => {
    const r = 0.9 + Math.random() ** 2 * 2.8;
    return { x: Math.random() * W, y, r, vy: 0.45 + r * 0.35 + Math.random() * 0.3, wind: Math.random() * 0.4 - 0.2, phase: Math.random() * 6.28 };
  };
  const resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = calm.matches ? 0 : clamp(Math.round((W * H) / 8500), 45, 170);
    flakes = Array.from({ length: count }, () => newFlake(Math.random() * H));
    needsMeasure = true;
  };

  const frame = (now: number) => {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(3, (now - last) / 16.67);
    last = now;
    if (needsMeasure && fontsReady) {
      needsMeasure = false;
      readTint();
      ledges.forEach(measure);
    }

    const sx = window.scrollX, sy = window.scrollY;
    const visible: Ledge[] = [];
    ledges.forEach((l) => {
      const y = l.pageY - sy;
      if (l.ready && y > -l.h - 40 && y < H + 40) visible.push(l);
    });

    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = tint.flake;
    ctx.beginPath();
    for (const f of flakes) {
      const y0 = f.y;
      f.y += f.vy * dt;
      f.x += (f.wind + Math.sin(now * 0.0008 + f.phase) * 0.25) * dt;
      if (f.x > W + 4) f.x = -4;
      if (f.x < -4) f.x = W + 4;

      let landed = false;
      for (const l of visible) {
        const col = Math.floor((f.x - (l.pageX - sx) + PAD) / STEP);
        if (col < 0 || col >= l.snow.length || l.cap[col] <= 0 || now < l.quietUntil) continue;
        const surface = l.pageY - sy + l.base[col] - l.snow[col];
        if (y0 < surface && f.y >= surface && Math.random() < 0.55) {
          deposit(l, col, 0.5 + f.r * 0.45, 3 + Math.round(f.r));
          landed = true;
          break;
        }
      }
      if (landed || f.y > H + 5) {
        Object.assign(f, newFlake(-5));
        continue;
      }
      ctx.moveTo(f.x + f.r, f.y);
      ctx.arc(f.x, f.y, f.r, 0, 6.283);
    }
    ctx.fill();
    ctx.globalAlpha = 1;

    // 细雪：肉眼看不见的小雪也在慢慢积
    if (!calm.matches) {
      for (const l of visible) {
        if (now > l.quietUntil && Math.random() < 0.05 * dt) {
          deposit(l, Math.floor(Math.random() * l.snow.length), 0.5, 5);
        }
      }
    }

    powder = powder.filter((p) => (p.life += dt) < p.ttl && p.y < H + 10);
    for (const p of powder) {
      p.vy += 0.09 * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = 1 - p.life / p.ttl;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const l of visible) if (l.dirty) drawLedge(l);
  };

  let px = NaN, py = NaN;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (!(e.target as Element)?.closest?.('[data-snow-block]')) brush(isNaN(px) ? e.clientX : px, isNaN(py) ? e.clientY : py, e.clientX, e.clientY, 20);
    px = e.clientX;
    py = e.clientY;
  };
  const onLeave = () => { px = py = NaN; };
  // 手机上用 touchmove：滑动页面时手指经过的地方也会拂雪
  let tx = 0, ty = 0;
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t || (e.target as Element)?.closest?.('[data-snow-block]')) return;
    if (e.type === 'touchstart') { tx = t.clientX; ty = t.clientY; }
    brush(tx, ty, t.clientX, t.clientY, 26);
    tx = t.clientX;
    ty = t.clientY;
  };

  const ro = new ResizeObserver(() => { needsMeasure = true; });
  ro.observe(document.body);
  window.addEventListener('resize', resize);
  calm.addEventListener('change', resize);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('touchstart', onTouch, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });

  // 字体到位后再描文字轮廓；最多等 2.5 秒，迟到的字体到了再重描
  const go = () => { fontsReady = true; needsMeasure = true; };
  const timer = window.setTimeout(go, 2500);
  document.fonts.ready.then(go);
  document.fonts.addEventListener('loadingdone', go);

  resize();
  raf = requestAnimationFrame(frame);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    ro.disconnect();
    window.removeEventListener('resize', resize);
    calm.removeEventListener('change', resize);
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    window.removeEventListener('touchstart', onTouch);
    window.removeEventListener('touchmove', onTouch);
    document.fonts.removeEventListener('loadingdone', go);
  };
}
