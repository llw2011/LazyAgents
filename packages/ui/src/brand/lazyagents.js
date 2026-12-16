/**
 * The LazyAgents mark (this fork's own, not upstream's): a round sleepy face with an antenna and two "z"s, on a tile.
 * Coordinates are a 1024 square, the same as packages/ui/scripts/app-icons/scenes.mjs (the app icons). Plain
 * JavaScript so the icon scripts run it with Node; the apps draw it from `markParts`.
 */
export const MARK_COLORS = {
  tileTop: "#312e81",
  tileBottom: "#1e1b4b",
  head: "#fcd34d",
  headLow: "#f59e0b",
  eye: "#1e1b4b",
  z: "#fef3c7",
};

/** The face (head, antenna, eyes) and the "z"s, as SVG geometry in the 1024 square. */
export const MARK = {
  tileRadius: 225,
  head: { cx: 450, cy: 600, r: 290 },
  antenna: { x1: 440, y1: 320, x2: 405, y2: 222, width: 26, ball: { cx: 400, cy: 205, r: 38 } },
  /** Each closed eye: a curve from (cx - 62, cy) through (cx, cy + 30) to (cx + 62, cy). */
  eyes: ["M290 585 Q352 645 414 585", "M486 585 Q548 645 610 585"],
  eyeWidth: 40,
  zs: [
    { d: "M720 160 H860 L720 300 H860", width: 46 },
    { d: "M600 250 H670 L600 320 H670", width: 30 },
  ],
};

/** The mark as a standalone SVG: `tile` false leaves out the square behind it. */
export function markSvg({ size = 1024, tile = true, title = "LazyAgents", id = "la" } = {}) {
  const c = MARK_COLORS;
  const m = MARK;
  const a = m.antenna;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">`,
    `<title>${title}</title>`,
    `<defs><linearGradient id="${id}-tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.tileTop}"/><stop offset="1" stop-color="${c.tileBottom}"/></linearGradient>`,
    `<linearGradient id="${id}-head" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.head}"/><stop offset="1" stop-color="${c.headLow}"/></linearGradient></defs>`,
    tile ? `<rect width="1024" height="1024" rx="${m.tileRadius}" fill="url(#${id}-tile)"/>` : "",
    `<path d="M${a.x1} ${a.y1} L${a.x2} ${a.y2}" stroke="${c.headLow}" stroke-width="${a.width}" stroke-linecap="round"/>`,
    `<circle cx="${a.ball.cx}" cy="${a.ball.cy}" r="${a.ball.r}" fill="${c.headLow}"/>`,
    `<circle cx="${m.head.cx}" cy="${m.head.cy}" r="${m.head.r}" fill="url(#${id}-head)"/>`,
    `<g fill="none" stroke="${c.eye}" stroke-width="${m.eyeWidth}" stroke-linecap="round">${m.eyes.map((d) => `<path d="${d}"/>`).join("")}</g>`,
    `<g fill="none" stroke="${tile ? c.z : c.headLow}" stroke-linecap="round" stroke-linejoin="round">${m.zs.map((z) => `<path d="${z.d}" stroke-width="${z.width}"/>`).join("")}</g>`,
    "</svg>\n",
  ].join("");
}
