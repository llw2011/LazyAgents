/**
 * Draws the desktop app's icons from the shared LazyAgents scenes, so the tray and the app icon
 * use the same sleepy face, antenna and "z"s as the rest of the fork. Run by CI before
 * `tauri build` (`bun apps/desktop/scripts/icons.ts`), then
 * `tauri icon` makes the .icns, .ico and PNG sizes from a 1024 px master: app-icon.png on macOS, app-icon-tile.png on
 * Windows and Linux.
 *
 * Outputs (all ignored by git):
 *   src-tauri/icons/tray/{idle,working,paused,offline,update,browsing,needs,attention}.png  36×36 template images (18 pt @2x)
 *   app-icon.png                                                   1024×1024 app icon master, macOS's shape (ADR 0179)
 *   app-icon-tile.png                                              1024×1024 the same, a full rounded square (Windows, Linux)
 *   src-tauri/icons/app/<id>.png, <id>-tile.png                    the icons a person may pick, Dock and window
 *
 * No dependencies: a tiny PNG encoder over node:zlib.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { png, render, resize } from "../../../packages/ui/scripts/app-icons/raster.mjs";
import { APP_ICON_IDS, macLayers, monoLayers, SCENES, tiled } from "../../../packages/ui/scripts/app-icons/scenes.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/* ---------- PNG ---------- */

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = (CRC_TABLE[(c ^ b) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** RGBA pixels (width × height × 4) to a PNG file. */
export function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const header = new Uint8Array(13);
  const hv = new DataView(header.buffer);
  hv.setUint32(0, width);
  hv.setUint32(4, height);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = new Uint8Array(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1);
  }
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", new Uint8Array(deflateSync(raw, { level: 9 }))),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/* ---------- Tray: 36×36 template images (only alpha counts; macOS tints them) ---------- */

type TrayState = "idle" | "working" | "paused" | "offline" | "update" | "browsing" | "needs" | "attention";
const TRAY_PX = 36;
const TRAY_MARK = monoLayers(SCENES.night.light());
const SS = 4; // supersampling per axis

/** The shared 1024 px mark inside a 32 px square, with a 2 px transparent margin. */
function markCoverage(px: number, py: number): boolean {
  let covered = false;
  for (const layer of TRAY_MARK) {
    if (layer.mask((px - 2) * 32, (py - 2) * 32)) covered = !layer.erase;
  }
  return covered;
}

function trayCoverage(state: TrayState, px: number, py: number): boolean {
  if (state === "offline") {
    // An outline of the same face, including its antenna, eyes and "z"s.
    return (
      markCoverage(px, py) &&
      !(
        markCoverage(px - 1.5, py) &&
        markCoverage(px + 1.5, py) &&
        markCoverage(px, py - 1.5) &&
        markCoverage(px, py + 1.5)
      )
    );
  }
  if (state === "working" || state === "paused") {
    const bx = 27;
    const by = 27;
    if (Math.hypot(px - bx, py - by) <= 8) {
      return state === "paused"
        ? Math.abs(py - by) <= 4 && Math.abs(Math.abs(px - bx) - 2.5) <= 1
        : [-3, 0, 3].some((offset) => Math.hypot(px - bx - offset, py - by + offset) <= 1.2);
    }
  }
  if (state === "browsing" || state === "needs") {
    // A badge cut out of the bottom-right corner: a ring while an agent is in its browser, a
    // filled dot when one needs a person. Same place and gap as the update badge.
    const bx = 28;
    const by = 28;
    const d = Math.hypot(px - bx, py - by);
    if (d <= 8) {
      if (d > 6.4) return false; // the gap around the badge
      return state === "needs" ? true : d >= 3.6;
    }
  }
  if (state === "attention") {
    // One of this computer's essentials fell (ADR 0265 §7): the update badge's place, a filled disc with an
    // exclamation mark cut out of it (the update badge draws its arrow alone, the needs dot has no mark).
    const bx = 27;
    const by = 27;
    const d = Math.hypot(px - bx, py - by);
    if (d <= 8.6) {
      if (d > 7.2) return false; // the gap around the badge
      const mark =
        distToSegment(px, py, bx, by - 4.2, bx, by + 0.6) <= 1.2 || Math.hypot(px - bx, py - (by + 3.6)) <= 1.35;
      return !mark;
    }
  }
  if (state === "update") {
    // A round badge cut out of the bottom-right corner, with a down arrow in it.
    const bx = 27;
    const by = 27;
    const d = Math.hypot(px - bx, py - by);
    if (d <= 8.6) {
      if (d > 7.2) return false; // the gap around the badge
      const half = 1.15;
      return (
        distToSegment(px, py, bx, by - 4, bx, by + 3.2) <= half ||
        distToSegment(px, py, bx - 3, by + 0.4, bx, by + 3.4) <= half ||
        distToSegment(px, py, bx + 3, by + 0.4, bx, by + 3.4) <= half
      );
    }
  }
  return markCoverage(px, py);
}

export function trayPng(state: TrayState): Uint8Array {
  const rgba = new Uint8Array(TRAY_PX * TRAY_PX * 4);
  for (let y = 0; y < TRAY_PX; y++)
    for (let x = 0; x < TRAY_PX; x++) {
      let hits = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) if (trayCoverage(state, x + (sx + 0.5) / SS, y + (sy + 0.5) / SS)) hits++;
      const i = (y * TRAY_PX + x) * 4;
      rgba[i] = 0;
      rgba[i + 1] = 0;
      rgba[i + 2] = 0;
      rgba[i + 3] = Math.round((hits / (SS * SS)) * 255);
    }
  return encodePng(TRAY_PX, TRAY_PX, rgba);
}

/* ---------- App icon (ADR 0179): from the app icons' generator (packages/ui/scripts/app-icons) ---------- */

/**
 * The bundle's masters (1024; `tauri icon` makes the .icns, .ico and PNGs from one) are the shipped icon: macOS's
 * shape and shadow, which sits inside Apple's grid with a margin all round, for the .icns; and the full rounded square
 * for Windows and Linux, whose taskbars draw an icon edge to edge, so the macOS margin would show it smaller than its
 * neighbours. Every icon's Dock picture (512) and window picture (256, the rounded square) are what the person may pick
 * while the app runs (src/app_icon.rs embeds them).
 */
function appIcons(): {
  master: Uint8Array;
  tile: Uint8Array;
  dock: Map<string, Uint8Array>;
  window: Map<string, Uint8Array>;
} {
  const dock = new Map<string, Uint8Array>();
  const window = new Map<string, Uint8Array>();
  let master: Uint8Array | null = null;
  let tile: Uint8Array | null = null;
  for (const id of APP_ICON_IDS) {
    const scene = SCENES[id];
    const mac = render(1024, macLayers(scene.light()));
    const square = render(1024, tiled(scene.light()));
    if (id === APP_ICON_IDS[0]) {
      master = png(mac);
      tile = png(square);
    }
    dock.set(id, png(resize(mac, 512)));
    window.set(id, png(resize(square, 256)));
  }
  if (!master || !tile) throw new Error("icons: no app icons");
  return { master, tile, dock, window };
}

/* ---------- Write ---------- */

if (import.meta.main) {
  const trayDir = join(root, "src-tauri", "icons", "tray");
  mkdirSync(trayDir, { recursive: true });
  for (const state of ["idle", "working", "paused", "offline", "update", "browsing", "needs", "attention"] as const) {
    writeFileSync(join(trayDir, `${state}.png`), trayPng(state));
  }
  const icons = appIcons();
  writeFileSync(join(root, "app-icon.png"), icons.master);
  writeFileSync(join(root, "app-icon-tile.png"), icons.tile);
  const appDir = join(root, "src-tauri", "icons", "app");
  mkdirSync(appDir, { recursive: true });
  for (const [id, bytes] of icons.dock) writeFileSync(join(appDir, `${id}.png`), bytes);
  for (const [id, bytes] of icons.window) writeFileSync(join(appDir, `${id}-tile.png`), bytes);
  console.log(`icons: tray (8 states), app-icon.png, app-icon-tile.png and ${icons.dock.size} app icons written`);
}
