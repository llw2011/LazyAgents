import { expect, test } from "bun:test";
import { inflateSync } from "node:zlib";
import { trayPng } from "../scripts/icons";

const states = ["idle", "working", "paused", "offline", "update", "browsing", "needs"] as const;

/** Read the RGBA PNG's scanlines, without changing the generator's transparent template pixels. */
function picture(state: (typeof states)[number]) {
  const bytes = Buffer.from(trayPng(state));
  expect(bytes.readUInt32BE(16)).toBe(36);
  expect(bytes.readUInt32BE(20)).toBe(36);
  expect(bytes[25]).toBe(6);
  const chunks: Buffer[] = [];
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    if (bytes.toString("ascii", at + 4, at + 8) === "IDAT") chunks.push(bytes.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  for (let y = 0; y < 36; y++) expect(raw[y * 145]).toBe(0);
  const alpha = (x: number, y: number) => raw[y * 145 + 1 + x * 4 + 3] ?? 0;
  return { bytes, raw, alpha };
}

test("the menu bar uses the round LazyAgents face and its detached sleeping mark", () => {
  const { alpha } = picture("idle");
  expect(alpha(6, 14)).toBe(0); // No upstream square body's left edge.
  expect(alpha(31, 18)).toBe(0);
  expect(alpha(16, 25)).toBeGreaterThan(240); // Round face.
  expect(alpha(26, 7)).toBeGreaterThan(180); // The detached Z above it.
  expect(alpha(26, 16)).toBe(0); // Gap between the face and the sleeping mark.
});

test("all seven states remain distinct monochrome templates with transparent margins", () => {
  const images = states.map(picture);
  expect(new Set(images.map(({ bytes }) => bytes.toString("base64"))).size).toBe(states.length);
  for (const { raw, alpha } of images) {
    let ink = 0;
    for (let y = 0; y < 36; y++) {
      for (let x = 0; x < 36; x++) {
        const at = y * 145 + 1 + x * 4;
        expect(raw.subarray(at, at + 3).every((v) => v === 0)).toBe(true);
        ink += alpha(x, y);
      }
    }
    expect(ink).toBeGreaterThan(10_000);
    expect(alpha(0, 0)).toBe(0);
    expect(alpha(35, 0)).toBe(0);
  }
});

test("browser, attention, pause and update badges keep their different meanings", () => {
  expect(picture("browsing").alpha(28, 28)).toBe(0);
  expect(picture("needs").alpha(28, 28)).toBe(255);
  expect(picture("paused").alpha(24, 27)).toBe(255);
  expect(picture("paused").alpha(27, 27)).toBe(0);
  expect(picture("update").alpha(27, 27)).toBe(255);
});
