import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  LAUNCH,
  LOGO,
  launchesAtOnce,
  launchSkyTones,
  SPRITES,
  sleepMotion,
  spriteY,
  waitLine,
} from "../../src/features/launch/logic";

describe("launch splash", () => {
  test("a ready session skips the minimum only during the first frames", () => {
    expect(launchesAtOnce(0)).toBe(true);
    expect(launchesAtOnce(LAUNCH.quick * 1000)).toBe(true);
    expect(launchesAtOnce(LAUNCH.quick * 1000 + 1)).toBe(false);
  });
  test("starts on the native image: the whole sleepy tile is 120 pt", () => {
    expect(LOGO).toBe(120);
  });

  test("one line only once it's late: why it waits", () => {
    expect(waitLine(false, true)).toBeNull();
    expect(waitLine(true, false)).toBe("slow");
    expect(waitLine(true, true)).toBe("offline");
  });

  test("the launch and server scan use this fork's brand, including the splash's drifting marks", () => {
    const splash = readFileSync(new URL("../../src/features/launch/LaunchSplash.tsx", import.meta.url), "utf8");
    const scan = readFileSync(new URL("../../app/(auth)/(pages)/scan.tsx", import.meta.url), "utf8");
    expect(splash).toMatch(/>\s*LazyAgents\s*</);
    expect(splash).toContain("<SleepyMark size={LOGO} still={reduced}");
    expect(splash).toContain("assets/images/splash-icon.png");
    expect(splash).not.toMatch(/drawAgent|spriteGrid|\.chat|>\s*agentes\s*</);
    expect(scan).toContain("<LogoMark");
    expect(scan).not.toContain('id: "agentes"');
  });

  test("the sleepy mark starts still, breathes within its tile and lets the dream letters drift", () => {
    const rest = sleepMotion(0);
    expect(rest).toEqual({ scaleX: 1, scaleY: 1, rotate: -0, faceY: -0, dreamY: -0, dreamOpacity: 1 });
    const breath = sleepMotion(1);
    expect(breath.scaleY).toBeGreaterThan(rest.scaleY);
    expect(breath.scaleY).toBeLessThanOrEqual(1.04);
    expect(breath.faceY).toBeLessThan(0);
    expect(breath.dreamY).toBeLessThan(breath.faceY);
    expect(breath.dreamOpacity).toBeGreaterThan(0);
    expect(breath.dreamOpacity).toBeLessThan(1);
    expect(sleepMotion(-1)).toEqual(rest);
    expect(sleepMotion(2)).toEqual(breath);
  });

  test("the sprites stay inside the sky as they rise, and wait while it is low", () => {
    for (const s of SPRITES) {
      expect(spriteY(s, 1, 0.1)).toBeNull();
      for (let t = 0; t < 30; t += 0.7) {
        const y = spriteY(s, t, LAUNCH.sky);
        expect(y).not.toBeNull();
        // From near the bottom up to a little under the sky's top (it starts at 1 - 0.5).
        expect(y as number).toBeLessThanOrEqual(0.95);
        expect(y as number).toBeGreaterThan(1 - LAUNCH.sky + 0.05);
      }
    }
    // They move up over time.
    const s = SPRITES[0];
    expect(spriteY(s, 0.5, LAUNCH.sky) as number).toBeLessThan(spriteY(s, 0, LAUNCH.sky) as number);
  });

  test("waiting on the person, the sprites rise only above the panel at the bottom", () => {
    const bottom = 0.6;
    for (const s of SPRITES)
      for (let t = 0; t < 30; t += 0.7) {
        const y = spriteY(s, t, LAUNCH.waitingSky, bottom);
        expect(y).not.toBeNull();
        expect(y as number).toBeLessThanOrEqual(bottom);
        expect(y as number).toBeGreaterThan(1 - LAUNCH.waitingSky + 0.05);
      }
    // No room between the sky's top and the panel: none.
    expect(spriteY(SPRITES[0], 1, LAUNCH.waitingSky, 0.48)).toBeNull();
  });

  test("the sky starts from the screen's own background", () => {
    expect(launchSkyTones("#ffffff", false)[0]).toBe("#ffffff");
    expect(launchSkyTones("#0f0f0e", true)[0]).toBe("#0f0f0e");
    expect(launchSkyTones("#ffffff", false).length).toBeLessThanOrEqual(8);
  });
});
