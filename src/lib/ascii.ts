export type AsciiSource = HTMLVideoElement | HTMLImageElement | HTMLCanvasElement;

export const CHARSETS = {
  ascii: " .'`,:;-~+=*xX#%@",
  blocks: " ·░▒▓█",
  binary: "  .01",
  flora: " .·:+*✻❀",
} as const;

export type CharsetName = keyof typeof CHARSETS;

export type Inset = { img: HTMLImageElement; x0: number; y0: number; x1: number; y1: number };

export type ProjectedText = {
  text: string;
  font: string;
  width: number;
  x: number;
  y: number;
  depth?: number;
  lamp?: { x: number; y: number };
};

export type AsciiOptions = {
  fontSize: number;
  lineHeight: number;
  charset: CharsetName;
  grain: number;
  flicker: number;
  gamma: number;
  fps: number;
  titleSub: number;
};

const DEFAULTS: AsciiOptions = {
  fontSize: 11,
  lineHeight: 1.05,
  charset: "ascii",
  grain: 0.05,
  flicker: 0.04,
  gamma: 1.05,
  fps: 30,
  titleSub: 2,
};

const TONES = 6;
const SCRAMBLE = "!#$%&*+/<=>?@[]^{}~|01x";

function readColor(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `hsl(${v})` : fallback;
}

function parseHsl(c: string): [number, number, number] {
  const m = c.match(/hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/);
  return m ? [+m[1], +m[2], +m[3]] : [0, 0, 80];
}

function mixHsl(a: string, b: string, t: number) {
  const A = parseHsl(a);
  const B = parseHsl(b);

  let dh = B[0] - A[0];
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  return `hsl(${A[0] + dh * t} ${A[1] + (B[1] - A[1]) * t}% ${A[2] + (B[2] - A[2]) * t}%)`;
}

function hash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const BURN = {
  white: "hsl(48 100% 93%)",
  amber: "hsl(34 100% 60%)",
  ember: "hsl(14 90% 45%)",
  char: "hsl(18 55% 20%)",
  ghost: "hsl(46 14% 22%)",
  shade: "hsl(46 8% 13%)",
  ink: "hsl(48 45% 92%)",
};
const FRAME = "hsl(46 20% 45%)";
const SHADE_FILL = "hsl(80 14% 2%)";
const FUSE_MS = 420;
const LIGHT = [80, 12, 4];
const BURN_MS = 2600;
const FINE_SUB = 4;
const GHOST_MAX = 0.4;
const INSET_MIN_CELL = 4;

export class AsciiRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sample: HTMLCanvasElement;
  private sctx: CanvasRenderingContext2D;
  private atlas: HTMLCanvasElement;
  private opts: AsciiOptions;
  private source: AsciiSource | null = null;

  private dpr = 1;
  private cols = 0;
  private rows = 0;
  private cw = 0;
  private ch = 0;
  private atlasDirty = true;
  private glyphs = "";

  private raf = 0;
  private last = 0;
  private running = false;
  private visible = true;
  private tainted = false;

  private lo = 0.05;
  private hi = 0.85;

  private projection: ProjectedText | null = null;
  private mask: HTMLCanvasElement;
  private mctx: CanvasRenderingContext2D;

  private fmask: HTMLCanvasElement;
  private fmctx: CanvasRenderingContext2D;
  private fatlas: HTMLCanvasElement;
  private xmask: HTMLCanvasElement;
  private xmctx: CanvasRenderingContext2D;
  private fw = 0;
  private fh = 0;

  private burnStart = 0;
  private burnX = 0;
  private burnY = 0;
  private noise = new Float32Array(0);
  private lightStyle = "";

  private titleRoot: HTMLElement | null = null;
  private titleDepth = 1.06;

  private heat = new WeakMap<HTMLElement, number>();
  private titleRects: { x0: number; x1: number; y0: number; y1: number; h: number }[] = [];
  private prevNow = 0;

  private revealStart = 0;
  private revealDur = 0;

  private inset: Inset | null = null;
  private insetStart = 0;
  private insetKey = "";
  private insetArt: HTMLCanvasElement | null = null;
  private toneColors: string[] = [];

  private io: IntersectionObserver;
  private ro: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, opts: Partial<AsciiOptions> = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.sample = document.createElement("canvas");
    this.sctx = this.sample.getContext("2d", { willReadFrequently: true })!;
    this.atlas = document.createElement("canvas");
    this.mask = document.createElement("canvas");
    this.mctx = this.mask.getContext("2d", { willReadFrequently: true })!;
    this.fmask = document.createElement("canvas");
    this.fmctx = this.fmask.getContext("2d", { willReadFrequently: true })!;
    this.fatlas = document.createElement("canvas");
    this.xmask = document.createElement("canvas");
    this.xmctx = this.xmask.getContext("2d", { willReadFrequently: true })!;
    this.opts = { ...DEFAULTS, ...opts };

    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
    });
    this.io.observe(canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);

    document.fonts.load('500 10px "IBM Plex Mono"').then(() => (this.atlasDirty = true), () => {});

    this.resize();
  }

  set(opts: Partial<AsciiOptions>) {
    const prev = this.opts;
    this.opts = { ...prev, ...opts };
    if (
      prev.fontSize !== this.opts.fontSize ||
      prev.lineHeight !== this.opts.lineHeight ||
      prev.charset !== this.opts.charset ||
      prev.titleSub !== this.opts.titleSub
    ) {
      this.resize();
    }
  }

  setSource(src: AsciiSource | null, reveal = 0) {
    this.source = src;
    this.tainted = false;
    if (reveal > 0) {
      this.revealStart = performance.now();
      this.revealDur = reveal;
    }
  }

  burn(clientX: number, clientY: number) {
    if (this.burnStart) return;
    const r = this.canvas.getBoundingClientRect();
    this.burnX = ((clientX - r.left) * this.dpr) / this.cw;
    this.burnY = ((clientY - r.top) * this.dpr) / this.ch;
    this.burnStart = performance.now();
  }

  setInset(inset: Inset | null) {
    if (inset?.img !== this.inset?.img) this.insetStart = performance.now();
    this.inset = inset;
  }

  private renderInset(w: number, h: number) {
    const img = this.inset!.img;
    const key = `${img.src}|${w}|${h}`;
    if (key === this.insetKey) return this.insetArt;
    this.insetKey = key;
    this.insetArt = null;

    const W = w * this.cw, H = h * this.ch;
    const gw = Math.max(INSET_MIN_CELL, Math.round(this.cw / 2));
    const gh = Math.round((gw * this.ch) / this.cw);
    const gc = Math.ceil(W / gw), gr = Math.ceil(H / gh);

    const c = document.createElement("canvas");
    c.width = gc;
    c.height = gr;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.imageSmoothingQuality = "high";
    const target = W / H;
    const cWid = Math.min(img.width, img.height * target);
    const cHei = cWid / target;
    let d: Uint8ClampedArray;
    try {
      x.drawImage(img, (img.width - cWid) / 2, 0, cWid, cHei, 0, 0, gc, gr);
      d = x.getImageData(0, 0, gc, gr).data;
    } catch {
      return null;
    }
    const lum = new Float32Array(gc * gr);
    for (let i = 0; i < lum.length; i++) lum[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    const sorted = lum.slice().sort();
    const lo = sorted[Math.floor(sorted.length * 0.02)];
    const range = Math.max(0.15, sorted[Math.floor(sorted.length * 0.98)] - lo);

    const nG = this.glyphs.length;
    const atlas = document.createElement("canvas");
    atlas.width = nG * gw;
    atlas.height = TONES * gh;
    const a = atlas.getContext("2d")!;
    a.font = `500 ${(this.opts.fontSize * this.dpr * gw) / this.cw}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
    a.textBaseline = "middle";
    a.textAlign = "center";
    for (let tone = 0; tone < TONES; tone++) {
      a.fillStyle = this.toneColors[tone];
      for (let i = 0; i < nG; i++) {
        a.save();
        a.beginPath();
        a.rect(i * gw, tone * gh, gw, gh);
        a.clip();
        a.fillText(this.glyphs[i], i * gw + gw / 2, tone * gh + gh / 2);
        a.restore();
      }
    }

    const art = document.createElement("canvas");
    art.width = W;
    art.height = H;
    const o = art.getContext("2d")!;
    for (let gy = 0; gy < gr; gy++)
      for (let gx = 0; gx < gc; gx++) {
        const n = (lum[gy * gc + gx] - lo) / range;
        const v = Math.pow(Math.min(1, Math.max(0, n)), this.opts.gamma);
        const gi = Math.round(v * (nG - 1));
        if (gi === 0) continue;
        const tone = Math.min(TONES - 1, Math.floor(v * TONES));
        o.drawImage(atlas, gi * gw, tone * gh, gw, gh, gx * gw, gy * gh, gw, gh);
      }
    this.insetArt = art;
    return art;
  }

  setTitleRoot(el: HTMLElement | null, depth = 1.06) {
    this.titleRoot = el;
    this.titleDepth = depth;
  }

  setProjection(p: ProjectedText | null) {
    this.projection = p;
    if (p && document.fonts) {
      document.fonts.load(`100px ${p.font}`).catch(() => {});
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (t: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      if (!this.visible || document.hidden) return;
      if (t - this.last < 1000 / this.opts.fps - 2) return;
      this.last = t;
      this.draw(t);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.stop();
    this.io.disconnect();
    this.ro.disconnect();
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { fontSize, lineHeight } = this.opts;
    const pcw = this.cw, pch = this.ch;
    this.cw = Math.round(fontSize * 0.6 * this.dpr);
    this.ch = Math.round(fontSize * lineHeight * this.dpr);

    if (pcw && pch) {
      this.burnX *= pcw / this.cw;
      this.burnY *= pch / this.ch;
    }
    this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr));
    this.cols = Math.max(1, Math.ceil(this.canvas.width / this.cw));
    this.rows = Math.max(1, Math.ceil(this.canvas.height / this.ch));
    this.sample.width = this.cols;
    this.sample.height = this.rows;
    this.mask.width = this.cols;
    this.mask.height = this.rows;
    this.fmask.width = this.cols * this.tsub;
    this.fmask.height = this.rows * this.tsub;
    this.xmask.width = this.cols * this.xsub;
    this.xmask.height = this.rows * this.xsub;

    const aspect = this.ch / this.cw;
    this.noise = new Float32Array(this.cols * this.rows);
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const yy = y * aspect;
        this.noise[y * this.cols + x] =
          vnoise(x / 9, yy / 9) * 0.55 + vnoise(x / 3.5, yy / 3.5) * 0.3 + vnoise(x / 1.5, yy / 1.5) * 0.15;
      }
    this.atlasDirty = true;
  }

  private buildAtlas() {
    this.glyphs = CHARSETS[this.opts.charset];
    const n = this.glyphs.length + SCRAMBLE.length;
    this.atlas.width = n * this.cw;
    this.atlas.height = (TONES + 8) * this.ch;
    const a = this.atlas.getContext("2d")!;
    a.clearRect(0, 0, this.atlas.width, this.atlas.height);
    const fontPx = this.opts.fontSize * this.dpr;
    a.font = `500 ${fontPx}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
    a.textBaseline = "middle";
    a.textAlign = "center";

    const dim = readColor("--ascii-dim", "hsl(90 15% 25%)");
    const mid = readColor("--ascii-mid", "hsl(95 45% 55%)");
    const hi = readColor("--ascii-hi", "hsl(45 40% 88%)");

    const all = this.glyphs + SCRAMBLE;
    const lit = readColor("--foreground", "hsl(45 32% 88%)");
    const extra = [lit, BURN.white, BURN.amber, BURN.ember, BURN.char, BURN.ghost, BURN.shade, BURN.ink];
    this.lightStyle = `hsl(${LIGHT[0]} ${LIGHT[1]}% ${LIGHT[2]}%)`;
    this.toneColors = Array.from({ length: TONES }, (_, tone) => {
      const t = tone / (TONES - 1);
      return t < 0.5 ? mixHsl(dim, mid, t * 2) : mixHsl(mid, hi, (t - 0.5) * 2);
    });
    this.insetKey = "";
    for (let tone = 0; tone < TONES + extra.length; tone++) {
      a.fillStyle = tone >= TONES ? extra[tone - TONES] : this.toneColors[tone];
      for (let i = 0; i < all.length; i++) {
        a.save();
        a.beginPath();
        a.rect(i * this.cw, tone * this.ch, this.cw, this.ch);
        a.clip();
        a.fillText(all[i], i * this.cw + this.cw / 2, tone * this.ch + this.ch / 2);
        a.restore();
      }
    }

    this.fw = Math.ceil(this.cw / this.tsub);
    this.fh = Math.ceil(this.ch / this.tsub);
    const fa = this.fatlas;
    fa.width = this.glyphs.length * this.fw;
    fa.height = 3 * this.fh;
    const f = fa.getContext("2d")!;
    f.clearRect(0, 0, fa.width, fa.height);
    f.font = `500 ${fontPx / this.tsub}px "IBM Plex Mono", ui-monospace, Menlo, monospace`;
    f.textBaseline = "middle";
    f.textAlign = "center";
    [BURN.ink, BURN.amber, BURN.ember].forEach((col, r) => {
      f.fillStyle = col;
      for (let i = 0; i < this.glyphs.length; i++) {
        f.save();
        f.beginPath();
        f.rect(i * this.fw, r * this.fh, this.fw, this.fh);
        f.clip();
        f.fillText(this.glyphs[i], i * this.fw + this.fw / 2, r * this.fh + this.fh / 2);
        f.restore();
      }
    });
    this.atlasDirty = false;
  }

  private draw(now: number) {
    const src = this.source;
    if (this.atlasDirty) this.buildAtlas();
    const { ctx, cols, rows, cw, ch } = this;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!src || this.tainted) return;

    const sw = src instanceof HTMLVideoElement ? src.videoWidth : src.width;
    const sh = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
    if (!sw || !sh) return;
    if (src instanceof HTMLVideoElement && src.readyState < 2) return;

    const target = (cols * cw) / (rows * ch);
    let cx = 0, cy = 0, cWid = sw, cHei = sh;
    if (sw / sh > target) {
      cWid = sh * target;
      cx = (sw - cWid) / 2;
    } else {
      cHei = sw / target;
      cy = (sh - cHei) / 2;
    }

    let data: Uint8ClampedArray;
    try {
      this.sctx.drawImage(src, cx, cy, cWid, cHei, 0, 0, cols, rows);
      data = this.sctx.getImageData(0, 0, cols, rows).data;
    } catch {
      this.tainted = true;
      return;
    }

    const hist = new Uint32Array(64);
    for (let i = 0; i < data.length; i += 16) hist[data[i] >> 2]++;
    const total = data.length / 16;
    let acc = 0, lo = 0, hi = 63;
    for (let i = 0; i < 64; i++) {
      acc += hist[i];
      if (acc < total * 0.12) lo = i;
      if (acc < total * 0.995) hi = i;
    }
    this.lo += ((lo / 63) - this.lo) * 0.08;
    this.hi += (Math.max(hi / 63, this.lo + 0.2) - this.hi) * 0.08;
    const range = Math.max(0.15, this.hi - this.lo);

    const { grain, flicker, gamma } = this.opts;
    const exposure = 1 + (Math.random() - 0.5) * flicker * 2;
    const nG = this.glyphs.length;
    const atlas = this.atlas;
    const frameSeed = (now / 90) | 0;

    const lamp = this.projection?.lamp ?? { x: 0.5, y: 1.15 };
    const L = { x: cols * lamp.x, y: rows * lamp.y };
    const K = this.projection?.depth ?? 1.12;

    let text: Uint8ClampedArray | null = null;
    let shadow: Uint8ClampedArray | null = null;

    if (this.projection && !(this.burnStart && now - this.burnStart > BURN_MS * 1.4)) {
      text = this.drawMask(null, 0);
      shadow = this.drawMask({ ...L, k: K }, 0.8);
    }

    const reveal = this.revealDur ? Math.min(1, (now - this.revealStart) / this.revealDur) : 1;

    const aspect = ch / cw;
    const burning = this.burnStart > 0;
    let br = 0, hot = 0, scorch = 0;
    if (burning) {
      const t = Math.min(1.4, (now - this.burnStart) / BURN_MS);
      const maxR = Math.hypot(cols, rows * aspect) * 1.2;
      br = maxR * (0.06 * Math.min(1, t * 4) + 0.94 * Math.pow(t, 2.6));
      hot = 1.2 + br * 0.03;
      scorch = 2.5 + br * 0.14;
    }

    const ghostAlpha = burning ? Math.max(0, Math.min(1, (now - this.burnStart - BURN_MS) / 3000)) : 0;
    const lit = TONES, white = TONES + 1, amber = TONES + 2, ember = TONES + 3, charRow = TONES + 4, ghost = TONES + 5, shade = TONES + 6;

    let tText: Uint8ClampedArray | null = null;
    let tShadow: Uint8ClampedArray | null = null;
    let xText: Uint8ClampedArray | null = null;
    if (this.titleRoot && burning) {
      const dt = Math.min(100, now - (this.prevNow || now));
      const c = this.canvas.getBoundingClientRect();
      this.titleRects = [];
      this.titleRoot.querySelectorAll<HTMLElement>("[data-projected]").forEach((el) => {
        const on = !el.hasAttribute("data-no-fuse") && (el.matches(":hover") || el.matches(":focus-visible"));
        const h = Math.max(0, Math.min(1, (this.heat.get(el) ?? 0) + (on ? 1 : -1) * (dt / FUSE_MS)));
        this.heat.set(el, h);
        const r = el.getBoundingClientRect();
        this.titleRects.push({
          x0: ((r.left - c.left) * this.dpr) / cw,
          x1: ((r.right - c.left) * this.dpr) / cw,
          y0: ((r.top - c.top) * this.dpr) / ch,
          y1: ((r.bottom - c.top) * this.dpr) / ch,
          h,
        });
      });
      tText = this.drawElsMask(null, 0, this.tsub, "[data-projected]:not([data-fine])", this.fmctx);
      xText = this.titleRoot.querySelector("[data-projected][data-fine]")
        ? this.drawElsMask(null, 0, this.xsub, "[data-projected][data-fine]", this.xmctx)
        : null;
      tShadow = this.drawElsMask({ ...L, k: this.titleDepth }, 0.6);
    }
    this.prevNow = now;

    let ix0 = 0, iy0 = 0, ix1 = 0, iy1 = 0, iw = 0, iprog = 0;
    let art: HTMLCanvasElement | null = null;
    if (this.inset && burning) {
      ix0 = Math.round(this.inset.x0 * cols);
      ix1 = Math.round(this.inset.x1 * cols);
      iy0 = Math.round(this.inset.y0 * rows);
      iy1 = Math.round(this.inset.y1 * rows);
      iw = ix1 - ix0;
      if (iw > 2 && iy1 - iy0 > 2) art = this.renderInset(iw, iy1 - iy0);
      iprog = Math.min(1, (now - this.insetStart) / 260);
    }

    const TS = this.tsub, XS = this.xsub;
    let lastFill = "";
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let sx = x, sy = y;
        const i4 = (y * cols + x) * 4 + 3;
        const onText = text !== null && text[i4] > 115;

        let e = -1e9;
        if (burning) {
          const dx = x - this.burnX, dy = (y - this.burnY) * aspect;
          const n = this.noise[y * cols + x] - 0.5;
          e = br - (Math.hypot(dx, dy) + n * (5 + br * 0.55) + (hash(x, y + frameSeed) - 0.5) * 1.2);
          if (e > hot) {
            let onTitle = false;
            if (tText) {
              const fc = cols * TS;
              for (let j = 0; j < TS * TS && !onTitle; j++) {
                const fx = x * TS + (j % TS), fy = y * TS + ((j / TS) | 0);
                if (tText[(fy * fc + fx) * 4 + 3] > 36) onTitle = true;
              }
            }
            let onFine = false;
            if (xText && !onTitle) {
              const xc = cols * XS;
              for (let j = 0; j < XS * XS && !onFine; j++) {
                const fx = x * XS + (j % XS), fy = y * XS + ((j / XS) | 0);
                if (xText[(fy * xc + fx) * 4 + 3] > 36) onFine = true;
              }
            }
            const ts = tShadow && !onTitle && !onFine ? tShadow[i4] / 255 : 0;
            const fill = ts > 0.35 ? SHADE_FILL : this.lightStyle;
            if (fill !== lastFill) ctx.fillStyle = lastFill = fill;
            ctx.fillRect(x * cw, y * ch, cw, ch);
            if (onFine) {
              const xc = cols * XS, sw = cw / XS, sh = ch / XS;
              for (let j = 0; j < XS * XS; j++) {
                const ox = j % XS, oy = (j / XS) | 0;
                const cov = xText![((y * XS + oy) * xc + x * XS + ox) * 4 + 3] / 255;
                if (cov <= 0.14) continue;
                const g = Math.max(1, Math.round(Math.min(1, cov * 1.7) * (nG - 1)));
                ctx.drawImage(this.fatlas, g * this.fw, 0, this.fw, this.fh, x * cw + ox * sw, y * ch + oy * sh, sw, sh);
              }
            } else if (onTitle) {
              const fc = cols * TS, sw = cw / TS, sh = ch / TS;
              for (let j = 0; j < TS * TS; j++) {
                const ox = j % TS, oy = (j / TS) | 0;
                const fx = x * TS + ox, fy = y * TS + oy;
                const cov = tText![(fy * fc + fx) * 4 + 3] / 255;
                if (cov <= 0.14) continue;
                const g = Math.max(1, Math.round(Math.min(1, cov * 1.7) * (nG - 1)));
                let row = 0;

                const px = x + (ox + 0.5) / TS, py = y + (oy + 0.5) / TS;
                for (const t of this.titleRects) {
                  if (px < t.x0 - 1 || px > t.x1 + 1 || py < t.y0 || py >= t.y1) continue;
                  if (t.h <= 0) break;
                  const u = (px - t.x0) / (t.x1 - t.x0 || 1);
                  const front = t.h * 1.15 - hash(x, y + frameSeed) * 0.05;
                  if (u < front - 0.07) row = 2;
                  else if (u < front) row = 1;
                  break;
                }
                ctx.drawImage(this.fatlas, g * this.fw, row * this.fh, this.fw, this.fh, x * cw + ox * sw, y * ch + oy * sh, sw, sh);
              }
            } else if (art && x >= ix0 && x < ix1 && y >= iy0 && y < iy1) {
              if (hash(x, y) > iprog) continue;
              ctx.drawImage(art, (x - ix0) * cw, (y - iy0) * ch, cw, ch, x * cw, y * ch, cw, ch);
            } else if (ghostAlpha > 0) {
              const gv = Math.max(0, (data[(y * cols + x) * 4] / 255 - this.lo) / range);
              const g = Math.round(Math.min(1, gv) * (nG - 1));
              if (g > 0) {
                ctx.globalAlpha = ghostAlpha * GHOST_MAX;
                ctx.drawImage(atlas, g * cw, (ts > 0.35 ? shade : ghost) * ch, cw, ch, x * cw, y * ch, cw, ch);
                ctx.globalAlpha = 1;
              }
            }
            continue;
          }
          if (e > 0) {
            const g = nG - 1 - ((hash(x + frameSeed, y) * 4) | 0);
            ctx.drawImage(atlas, g * cw, (e > hot * 0.5 ? white : amber) * ch, cw, ch, x * cw, y * ch, cw, ch);
            continue;
          }
          if (e > -scorch) {
            const push = (1 + e / scorch) * 2.5;
            sx = Math.round(x - (dx / (Math.hypot(dx, dy) || 1)) * push);
            sy = Math.round(y - (dy / aspect / (Math.hypot(dx, dy) || 1)) * push);
            if (sx < 0 || sy < 0 || sx >= cols || sy >= rows) { sx = x; sy = y; }
          }
        }
        if (onText) {
          sx = Math.round(L.x + (x - L.x) * K);
          sy = Math.round(L.y + (y - L.y) * K);
          if (sx < 0 || sy < 0 || sx >= cols || sy >= rows) { sx = x; sy = y; }
        }
        let v = data[(sy * cols + sx) * 4] / 255;
        v = (v - this.lo) / range;
        v = v * exposure + (Math.random() - 0.5) * grain;
        if (onText) {
          v = 0.5 + Math.max(0, v) * 0.5;
        } else if (shadow) {
          v *= 1 - (shadow[i4] / 255) * 0.97;
        }
        if (v <= 0) continue;
        if (v > 1) v = 1;
        v = Math.pow(v, gamma);

        let gi = Math.round(v * (nG - 1));
        let tone = onText ? lit : Math.min(TONES - 1, Math.floor(v * TONES));
        if (e > -scorch && burning) {
          const f = -e / scorch;
          tone = f < 0.35 ? ember : charRow;
          gi = Math.max(1, Math.round(gi * (0.4 + f * 0.6)));
        }

        if (reveal < 1 && !burning) {
          const h = hash(x, y);
          if (h > reveal) {
            if (h - reveal < 0.18) {
              gi = nG + (((hash(x + frameSeed, y) * SCRAMBLE.length) | 0));
              tone = 1;
            } else continue;
          }
        }

        if (gi === 0) continue;
        ctx.drawImage(atlas, gi * cw, tone * ch, cw, ch, x * cw, y * ch, cw, ch);
      }
    }
    if (art) {
      ctx.globalAlpha = iprog;
      ctx.strokeStyle = FRAME;
      ctx.lineWidth = this.dpr;
      ctx.strokeRect(ix0 * cw - this.dpr, iy0 * ch - this.dpr, iw * cw + 2 * this.dpr, (iy1 - iy0) * ch + 2 * this.dpr);
      ctx.globalAlpha = 1;
    }
  }

  private drawMask(scale: { x: number; y: number; k: number } | null, blur: number) {
    const p = this.projection!;
    const { cols, rows, mctx: m } = this;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.filter = blur ? `blur(${blur}px)` : "none";
    m.clearRect(0, 0, cols, rows);
    if (scale) {
      m.translate(scale.x, scale.y);
      m.scale(scale.k, scale.k);
      m.translate(-scale.x, -scale.y);
    }

    m.scale(1 / this.cw, 1 / this.ch);
    const W = this.canvas.width;
    const H = this.canvas.height;
    const lines = p.text.split("\n");
    m.font = `100px ${p.font}`;
    const w100 = Math.max(...lines.map((l) => m.measureText(l).width), 1);
    const lh = 0.86;
    const size = Math.min((W * p.width * 100) / w100, (H * 0.62) / (lines.length * lh));
    m.font = `${size}px ${p.font}`;
    m.textAlign = "center";
    m.textBaseline = "middle";
    m.fillStyle = "#fff";
    const top = H * p.y - ((lines.length - 1) * lh * size) / 2;
    lines.forEach((l, i) => m.fillText(l, W * p.x, top + i * lh * size));
    return m.getImageData(0, 0, cols, rows).data;
  }

  private get tsub() {
    return this.opts.titleSub;
  }

  private get xsub() {
    return Math.max(FINE_SUB, this.opts.titleSub);
  }

  private drawElsMask(
    scale: { x: number; y: number; k: number } | null,
    blur: number,
    sub = 1,
    sel = "[data-projected]",
    m = this.mctx,
  ) {
    const { dpr } = this;
    const cols = this.cols * sub, rows = this.rows * sub;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.filter = blur ? `blur(${blur}px)` : "none";
    m.clearRect(0, 0, cols, rows);
    m.textAlign = "left";
    m.textBaseline = "middle";
    m.fillStyle = "#fff";
    const c = this.canvas.getBoundingClientRect();
    this.titleRoot!.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      m.save();
      if (scale) {
        const k = scale.k;
        m.translate(scale.x, scale.y);
        m.scale(k, k);
        m.translate(-scale.x, -scale.y);
      }
      m.scale((dpr * sub) / this.cw, (dpr * sub) / this.ch);
      const x = r.left - c.left;
      const y = r.top - c.top + r.height / 2;
      m.translate(x, y);
      m.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const txt = el.textContent ?? "";
      m.fillText(cs.textTransform === "uppercase" ? txt.toUpperCase() : txt, 0, 0);
      m.restore();
    });
    return m.getImageData(0, 0, cols, rows).data;
  }
}
