/**
 * Pixel art for the installers' pictures (installer-art.ts for Windows, dmg-art.ts for the macOS .dmg), drawn from
 * the agent engine and the sky's tones so the installers show the same agent and sky as the app's cover.
 *
 * No dependencies: the wordmark is outlines as path data ("LazyAgents" in Funnel Display, SIL Open Font
 * License 1.1), filled here, and small BMP and PNG writers.
 */
import { deflateSync } from "node:zlib";
import { bodyTones, EYE_COLOR, eyeShapes, inBody, toneAt } from "../../../packages/ui/src/agent/engine.js";
import { SKY_TONES } from "../../../packages/ui/src/sky/math";

export type RGB = [number, number, number];

export const hex = (h: string): RGB => {
  const n = Number.parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const WHITE: RGB = [255, 255, 255];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The sky's run from deep to light (the cover's sky). */
export const SKY = (SKY_TONES as string[]).map(hex);

/** A picture `w`×`h` pixels, drawn in points of `k` pixels each (2 = twice the size it shows at). */
export class Picture {
  readonly px: Float64Array;
  constructor(
    readonly w: number,
    readonly h: number,
    readonly k = 2,
  ) {
    this.px = new Float64Array(w * h * 3);
  }

  /** Paints (x, y) with `c` at `alpha` over what is there. */
  blend(x: number, y: number, c: RGB, alpha = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || alpha <= 0) return;
    const i = (y * this.w + x) * 3;
    for (let k = 0; k < 3; k++) this.px[i + k] = (this.px[i + k] as number) * (1 - alpha) + (c[k] as number) * alpha;
  }

  rect(x: number, y: number, w: number, h: number, c: RGB) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.blend(xx, yy, c);
  }

  /** A rect in points (rounded to whole pixels), at `alpha`. */
  box(x: number, y: number, w: number, h: number, c: RGB, alpha = 1) {
    const x0 = Math.round(x * this.k);
    const y0 = Math.round(y * this.k);
    const x1 = Math.round((x + w) * this.k);
    const y1 = Math.round((y + h) * this.k);
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) this.blend(xx, yy, c, alpha);
  }

  /** 24-bit BMP, rows bottom-up, each padded to 4 bytes. */
  bmp(): Uint8Array {
    const row = Math.ceil((this.w * 3) / 4) * 4;
    const size = 54 + row * this.h;
    const out = new Uint8Array(size);
    const v = new DataView(out.buffer);
    out[0] = 0x42; // "BM"
    out[1] = 0x4d;
    v.setUint32(2, size, true);
    v.setUint32(10, 54, true);
    v.setUint32(14, 40, true);
    v.setInt32(18, this.w, true);
    v.setInt32(22, this.h, true);
    v.setUint16(26, 1, true);
    v.setUint16(28, 24, true);
    v.setUint32(34, row * this.h, true);
    v.setInt32(38, 3780, true); // 96 dpi
    v.setInt32(42, 3780, true);
    for (let y = 0; y < this.h; y++) {
      const at = 54 + (this.h - 1 - y) * row;
      for (let x = 0; x < this.w; x++) {
        const i = (y * this.w + x) * 3;
        for (let k = 0; k < 3; k++) out[at + x * 3 + (2 - k)] = Math.round(this.px[i + k] as number); // BGR
      }
    }
    return out;
  }

  /** 8-bit RGB PNG at 72 dpi per point (a 2× picture says 144 dpi, as macOS expects of a Retina image). */
  png(): Uint8Array {
    const raw = new Uint8Array((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) {
      const at = y * (this.w * 3 + 1); // filter byte 0 (none), then the row
      for (let x = 0; x < this.w * 3; x++) raw[at + 1 + x] = Math.round(this.px[y * this.w * 3 + x] as number);
    }
    const ihdr = new Uint8Array(13);
    const hv = new DataView(ihdr.buffer);
    hv.setUint32(0, this.w);
    hv.setUint32(4, this.h);
    ihdr.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB, deflate, no filter set, not interlaced
    const phys = new Uint8Array(9);
    const pv = new DataView(phys.buffer);
    const perMeter = Math.round((72 * this.k) / 0.0254);
    pv.setUint32(0, perMeter);
    pv.setUint32(4, perMeter);
    phys[8] = 1; // meters
    const chunks = [
      chunk("IHDR", ihdr),
      chunk("pHYs", phys),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", new Uint8Array()),
    ];
    const sig = [137, 80, 78, 71, 13, 10, 26, 10];
    const out = new Uint8Array(sig.length + chunks.reduce((n, c) => n + c.length, 0));
    out.set(sig);
    let at = sig.length;
    for (const c of chunks) {
      out.set(c, at);
      at += c.length;
    }
    return out;
  }
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** One PNG chunk: length, type, data and the CRC of type + data. */
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = (CRC[(c ^ (out[i] as number)) & 255] as number) ^ (c >>> 8);
  v.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

/* ---------- The sky: ordered dither over a run of tones ---------- */

/** Dithers `tones` over the picture in cells of `cell` points; `at(u, v)` (0..1) picks along the tones. */
export function dither(p: Picture, tones: RGB[], at: (u: number, v: number) => number, cell = 2) {
  const size = cell * p.k;
  const cw = Math.ceil(p.w / size);
  const ch = Math.ceil(p.h / size);
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const val = Math.max(0, Math.min(0.999, at((x + 0.5) / cw, (y + 0.5) / ch))) * (tones.length - 1);
      const lo = Math.floor(val);
      const th = ((BAYER[(y & 3) * 4 + (x & 3)] as number) + 0.5) / 16;
      const tone = tones[val - lo > th ? Math.min(lo + 1, tones.length - 1) : lo] as RGB;
      p.rect(x * size, y * size, size, size, tone);
    }
}

/** A small pixel cloud (the landing's), at (x, y) in points, `cell` points per block. */
export function cloud(p: Picture, x: number, y: number, cell: number, tone: RGB) {
  const shape = ["..XXX...", ".XXXXXX.", "XXXXXXXX"];
  shape.forEach((line, j) => {
    [...line].forEach((c, i) => {
      if (c === "X") p.rect((x + i * cell) * p.k, (y + j * cell) * p.k, cell * p.k, cell * p.k, tone);
    });
  });
}

/* ---------- The agent: the engine's body, tones and eyes, still ---------- */

const SS = 4; // samples per axis on the edges

function inPill(u: number, v: number, e: { x: number; y: number; w: number; h: number }): boolean {
  if (u < e.x || u > e.x + e.w || v < e.y || v > e.y + e.h) return false;
  const r = Math.min(e.w, e.h) / 2;
  const cx = Math.min(Math.max(u, e.x + r), e.x + e.w - r);
  const cy = Math.min(Math.max(v, e.y + r), e.y + e.h - r);
  return (u - cx) ** 2 + (v - cy) ** 2 <= r * r;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** The engine's "arc" eye (drawEyes): the top half of an ellipse, stroked with round ends, in body units. */
function onArc(u: number, v: number, e: { x: number; y: number; w: number; h: number }, line: number): boolean {
  const lw = line;
  const rx = Math.max(0.5 / 128, e.w / 2 - lw / 2);
  const ry = e.h;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h;
  const steps = 24;
  for (let k = 0; k < steps; k++) {
    const a0 = Math.PI + (Math.PI * k) / steps;
    const a1 = Math.PI + (Math.PI * (k + 1)) / steps;
    const d = distToSegment(
      u,
      v,
      cx + rx * Math.cos(a0),
      cy + ry * Math.sin(a0),
      cx + rx * Math.cos(a1),
      cy + ry * Math.sin(a1),
    );
    if (d <= lw / 2) return true;
  }
  return false;
}

/** The agent (round eyes, as the cover) at (x, y) in points, `size` points wide; sky and 12 cells unless told. */
export function agent(p: Picture, x: number, y: number, size: number, happy = false, color = "sky", n = 12) {
  const s = Math.round(size * p.k);
  const ox = Math.round(x * p.k);
  const oy = Math.round(y * p.k);
  const tones = (bodyTones(color) as string[]).map(hex);
  const eyes = eyeShapes("round", happy ? { expression: "happy" } : {}) as {
    x: number;
    y: number;
    w: number;
    h: number;
    kind: string;
  }[];
  const line = Math.max(1.4, s * 0.055) / s;
  const eye = (u: number, v: number) => eyes.some((e) => (e.kind === "arc" ? onArc(u, v, e, line) : inPill(u, v, e)));
  for (let py = 0; py < s; py++)
    for (let px = 0; px < s; px++) {
      let hits = 0;
      let white = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const u = (px + (sx + 0.5) / SS) / s;
          const v = (py + (sy + 0.5) / SS) / s;
          if (!inBody(u, v)) continue;
          hits++;
          if (eye(u, v)) white++;
        }
      if (!hits) continue;
      const u = (px + 0.5) / s;
      const v = (py + 0.5) / s;
      const tone = tones[toneAt(Math.min(n - 1, Math.floor(u * n)), Math.min(n - 1, Math.floor(v * n)), n)] as RGB;
      p.blend(ox + px, oy + py, tone, hits / (SS * SS));
      if (white) p.blend(ox + px, oy + py, hex(EYE_COLOR), white / hits);
    }
}

/* ---------- The wordmark: "LazyAgents" in Funnel Display Medium ---------- */

/** Outlines at 100 px, baseline at y = 0 (made with fontTools from Funnel Display, SIL Open Font License 1.1). */
export const WORDMARK = {
  width: 561.75,
  lazyagents:
    "M7.7 0L7.7 -67.5L19.3 -67.5L19.3 -10L55.2 -10L55.2 0ZM78.6 0.9Q70 0.9 65 -3.3Q60.1 -7.6 60.1 -14.5Q60.1 -21.8 65.1 -25.7Q70.1 -29.7 79.4 -29.7L95.3 -29.7L95.3 -31.8Q95.3 -41.8 83.9 -41.8Q74.4 -41.8 72.4 -34.9L61 -34.9Q62.5 -42.7 68.5 -46.8Q74.4 -51 84 -51Q94.7 -51 100.4 -46Q106.1 -41.1 106.1 -31.7L106.1 -11.4L111.5 -11.4L111.5 0L99.7 0L99.7 -7.9L96.2 -7.9Q93.6 -3.7 89.2 -1.4Q84.8 0.9 78.6 0.9ZM80.2 -7.9Q84.5 -7.9 87.9 -9.6Q91.3 -11.2 93.3 -14Q95.3 -16.8 95.3 -20.3L95.3 -21.8L80 -21.8Q70.9 -21.8 70.9 -15Q70.9 -11.7 73.4 -9.8Q75.9 -7.9 80.2 -7.9ZM117.7 0L117.7 -7.2L146 -40.9L119.2 -40.9L119.2 -50L160 -50L160 -42.8L131.7 -9.1L160.5 -9.1L160.5 0ZM169.9 20L169.9 11L181.5 11L186.1 -0.1L164 -50L175.9 -50L191.7 -13.3L192.1 -13.3L207.2 -50L218.6 -50L197.2 0L192.6 10.8Q190.8 15.1 188.7 17.6Q186.5 20 181.8 20ZM219.6 0L248.4 -67.5L260.7 -67.5L289.2 0L277.5 0L269.6 -18.5L239 -18.5L231 0ZM242.6 -28.3L266.3 -28.3L254.7 -55.9L254.3 -55.9ZM318.6 21Q307.8 21 301.1 16.6Q294.3 12.2 293.1 4.3L305.1 4.3Q307.2 11.8 318.3 11.8Q325.6 11.8 329.4 8.4Q333.3 5 333.3 -1.3L333.3 -8.7L332.9 -8.7Q330.7 -4.5 326.6 -2.2Q322.4 0 316.7 0Q309.6 0 304.4 -3.1Q299.1 -6.2 296.3 -12Q293.4 -17.7 293.4 -25.5Q293.4 -37.2 299.8 -44.1Q306.2 -51 317.3 -51Q323.5 -51 327.9 -48.7Q332.2 -46.4 334.8 -42.1L338.3 -42.1L338.3 -50L350.1 -50L350.1 -38.6L344.4 -38.6L344.4 -1Q344.4 9.5 337.7 15.2Q330.9 21 318.6 21ZM319.4 -9.9Q325.7 -9.9 329.4 -13.4Q333 -16.9 333 -22.9L333 -28.2Q333 -34.1 329.3 -37.6Q325.6 -41.1 319.4 -41.1Q312.5 -41.1 308.6 -37Q304.8 -32.9 304.8 -25.5Q304.8 -18 308.6 -13.9Q312.5 -9.9 319.4 -9.9ZM382.8 1Q374.8 1 369 -2.2Q363.1 -5.4 359.9 -11.3Q356.7 -17.2 356.7 -25.2Q356.7 -33.1 359.9 -38.9Q363 -44.7 368.8 -47.9Q374.5 -51 382.3 -51Q389.8 -51 395.3 -48Q400.7 -45.1 403.6 -39.7Q406.6 -34.2 406.6 -26.7L406.6 -22.5L367.6 -22.5Q368.2 -15.7 372.2 -12Q376.1 -8.2 382.7 -8.2Q387.5 -8.2 390.6 -10.1Q393.7 -11.9 394.9 -15.6L406.3 -15.6Q404.5 -7.8 398.3 -3.4Q392.1 1 382.8 1ZM368 -30.4L395.7 -30.4Q395.1 -35.9 391.6 -38.9Q388.1 -41.8 382.3 -41.8Q376.6 -41.8 372.8 -38.9Q369.1 -35.9 368 -30.4ZM419 0L419 -38.6L413.3 -38.6L413.3 -50L425 -50L425 -42.1L428.5 -42.1Q431.3 -46.4 435.7 -48.6Q440.2 -50.9 446.5 -50.9Q456.5 -50.9 462.1 -45.3Q467.8 -39.7 467.8 -30.3L467.8 0L456.5 0L456.5 -28.3Q456.5 -34.5 453.1 -37.7Q449.8 -40.9 443.4 -40.9Q437 -40.9 433.7 -37.7Q430.3 -34.5 430.3 -28.3L430.3 0ZM493.8 0Q489.2 0 486.6 -2.3Q484.1 -4.7 484.1 -9.4L484.1 -41.2L475.1 -41.2L475.1 -50L484.2 -50L484.2 -65L495.3 -65L495.3 -50L507.7 -50L507.7 -41.2L495.4 -41.2L495.4 -8.9L509 -8.9L509 0ZM537.7 1Q527 1 520.9 -3.5Q514.7 -7.9 514.2 -15.9L525.2 -15.9Q525.8 -11.8 529 -9.8Q532.1 -7.8 538.2 -7.8Q548.5 -7.8 548.5 -14Q548.5 -16.5 546.9 -17.9Q545.3 -19.3 541.6 -20L530.6 -22.1Q516.2 -24.8 516.2 -35.7Q516.2 -42.7 521.7 -46.9Q527.1 -51 536.7 -51Q546.4 -51 552.1 -46.8Q557.8 -42.5 558.5 -34.9L547.6 -34.9Q546.7 -38.8 543.9 -40.6Q541.2 -42.4 536.2 -42.4Q531.7 -42.4 529.2 -40.9Q526.8 -39.5 526.8 -36.6Q526.8 -34.5 528.3 -33.2Q529.9 -31.9 533.3 -31.2L544.4 -29.1Q552 -27.7 555.5 -24.2Q559 -20.8 559 -14.9Q559 -7.4 553.5 -3.2Q548 1 537.7 1Z",
};

type Edge = [number, number, number, number];

/** M/L/Q/Z path data (absolute, as the outlines above) to line edges, curves flattened. */
export function edges(d: string, scale: number, dx: number, dy: number): Edge[] {
  const out: Edge[] = [];
  const tokens = d.match(/[MLQZ]|-?\d*\.?\d+/g) ?? [];
  let i = 0;
  let cmd = "";
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  const num = () => Number(tokens[i++]);
  const P = (px: number, py: number): [number, number] => [dx + px * scale, dy + py * scale];
  while (i < tokens.length) {
    const t = tokens[i] as string;
    if (/[MLQZ]/.test(t)) {
      cmd = t;
      i++;
      if (cmd === "Z") {
        out.push([...P(x, y), ...P(sx, sy)]);
        x = sx;
        y = sy;
      }
      continue;
    }
    if (cmd === "M") {
      x = sx = num();
      y = sy = num();
      cmd = "L";
    } else if (cmd === "L") {
      const nx = num();
      const ny = num();
      out.push([...P(x, y), ...P(nx, ny)]);
      x = nx;
      y = ny;
    } else if (cmd === "Q") {
      const cx = num();
      const cy = num();
      const nx = num();
      const ny = num();
      let px = x;
      let py = y;
      for (let k = 1; k <= 8; k++) {
        const s = k / 8;
        const qx = (1 - s) ** 2 * x + 2 * (1 - s) * s * cx + s * s * nx;
        const qy = (1 - s) ** 2 * y + 2 * (1 - s) * s * cy + s * s * ny;
        out.push([...P(px, py), ...P(qx, qy)]);
        px = qx;
        py = qy;
      }
      x = nx;
      y = ny;
    } else i++;
  }
  return out;
}

/** Coverage (0..1) per pixel of the shapes in `e` (non-zero winding), 4×4 samples. */
export function coverage(e: Edge[], w: number, h: number): Float64Array {
  const cov = new Float64Array(w * h);
  const n = 4;
  for (let row = 0; row < h * n; row++) {
    const sy = (row + 0.5) / n;
    const hits: [number, number][] = [];
    for (const [x0, y0, x1, y1] of e) {
      if (y0 === y1 || sy < Math.min(y0, y1) || sy >= Math.max(y0, y1)) continue;
      hits.push([x0 + ((sy - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    for (let col = 0; col < w * n; col++) {
      const sx = (col + 0.5) / n;
      let wind = 0;
      for (const [hx, dir] of hits) {
        if (hx > sx) break;
        wind += dir;
      }
      if (wind !== 0) cov[Math.floor(row / n) * w + Math.floor(col / n)] += 1 / (n * n);
    }
  }
  return cov;
}

/** A soft shadow under a coverage mask: box-blurred three times, `radius` px. */
export function blur(src: Float64Array, w: number, h: number, radius: number): Float64Array {
  let a = src;
  for (let pass = 0; pass < 3; pass++) {
    const b = new Float64Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++) sum += a[y * w + Math.min(w - 1, Math.max(0, x + k))] as number;
        b[y * w + x] = sum / (2 * radius + 1);
      }
    const c = new Float64Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let k = -radius; k <= radius; k++) sum += b[Math.min(h - 1, Math.max(0, y + k)) * w + x] as number;
        c[y * w + x] = sum / (2 * radius + 1);
      }
    a = c;
  }
  return a;
}

/** The cover's text shadow under `mask` (rgba(4,32,63,.5), 8 points of blur, 1 point down), then `mask` in white. */
function whiteWithShadow(p: Picture, layers: [Float64Array, number][]) {
  const both = (layers[0] as [Float64Array, number])[0].map((_, i) =>
    Math.min(
      1,
      layers.reduce((s, [m, a]) => s + (m[i] as number) * a, 0),
    ),
  );
  const shadow = blur(both, p.w, p.h, Math.round((8 * p.k) / 3));
  for (let yy = 0; yy < p.h; yy++)
    for (let xx = 0; xx < p.w; xx++) {
      const s = (shadow[Math.max(0, yy - p.k) * p.w + xx] as number) * 0.5;
      if (s > 0.002) p.blend(xx, yy, [4, 32, 63], s);
    }
  for (let i = 0; i < p.w * p.h; i++) {
    const x = i % p.w;
    const yy = Math.floor(i / p.w);
    for (const [m, a] of layers) p.blend(x, yy, WHITE, (m[i] as number) * a);
  }
}

/** The wordmark centred on `cx`, its baseline at `y` (points), `size` points tall, white with the cover's shadow. */
export function wordmark(p: Picture, cx: number, y: number, size: number) {
  const scale = (size * p.k) / 100;
  const dx = cx * p.k - (WORDMARK.width * scale) / 2;
  const dy = y * p.k;
  whiteWithShadow(p, [[coverage(edges(WORDMARK.lazyagents, scale, dx, dy), p.w, p.h), 1]]);
}

/** The wordmark as on the .dmg (it used to add upstream's dotted ".chat"; LazyAgents has none). */
export const dottedWordmark = wordmark;
