import { describe, expect, test } from "bun:test";
import {
  archParam,
  autoUpdateOn,
  CHECK_EVERY_MS,
  compareVersions,
  isNewer,
  latestOf,
  nextCheckIn,
  noteLines,
  parseLatest,
  quietMoment,
  releaseUrl,
  TRY_EVERY_MS,
  targetParam,
  tryDue,
  type UpdateMoment,
  updateStateOf,
} from "../src/control/version";

describe("compareVersions", () => {
  test("numeric order, not text order", () => {
    expect(compareVersions("0.10.0", "0.9.3")).toBe(1);
    expect(compareVersions("0.9.3", "0.10.0")).toBe(-1);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("v1.2", "1.2.0")).toBe(0);
  });
  test("a prerelease comes before its release", () => {
    expect(compareVersions("1.0.0-beta.2", "1.0.0")).toBe(-1);
    expect(compareVersions("0.0.1-beta.2", "0.0.1-beta.1")).toBe(1);
    expect(compareVersions("0.0.1-beta.10", "0.0.1-beta.9")).toBe(1);
    expect(compareVersions("0.0.1", "0.0.1-beta.10")).toBe(1);
    expect(compareVersions("1.0.0-beta.10", "1.0.0-beta.2")).toBe(1);
    expect(compareVersions("1.0.0", "1.0.0-rc.1")).toBe(1);
  });
  test("isNewer", () => {
    expect(isNewer("0.2.0", "0.1.9")).toBe(true);
    expect(isNewer("0.1.0", "0.1.0")).toBe(false);
    expect(isNewer("garbage", "0.1.0")).toBe(false);
  });
});

test("a check that failed is made again soon, and later each time, never past the usual wait", () => {
  expect(nextCheckIn(0)).toBe(CHECK_EVERY_MS);
  expect([1, 2, 3, 4].map(nextCheckIn)).toEqual([15_000, 30_000, 60_000, 120_000]);
  expect(nextCheckIn(50)).toBe(CHECK_EVERY_MS);
});

describe("latest release", () => {
  test("platform and architecture names, and the fork's release page", () => {
    expect(archParam("aarch64")).toBe("arm64");
    expect(archParam("x86_64")).toBe("x64");
    expect(targetParam("macos")).toBe("darwin");
    expect(targetParam("windows")).toBe("windows");
    expect(targetParam("linux")).toBe("linux");
    expect(releaseUrl("0.2.0")).toBe("https://github.com/llw2011/LazyAgents/releases/tag/v0.2.0");
    expect(latestOf({ version: "0.2.0", notes: "- x" })).toMatchObject({
      version: "0.2.0",
      url: "https://github.com/llw2011/LazyAgents/releases/tag/v0.2.0",
    });
    expect(latestOf(null)).toBeNull();
  });
  test("parses a release and refuses downloads off the fork's GitHub releases", () => {
    const ok = parseLatest({
      version: "0.2.0",
      url: "https://github.com/llw2011/LazyAgents/releases/download/v0.2.0/agentes_0.2.0_universal.dmg",
      sha256: "abc",
      notes: "- Pastas\n- Pedidos",
    });
    expect(ok?.version).toBe("0.2.0");
    expect(parseLatest({ version: "0.2.0", url: "https://evil.example/agentes.dmg" })).toBeNull();
    expect(
      parseLatest({ version: "0.2.0", url: "https://agents.example.org/api/desktop/download/0.2.0/a.dmg" }),
    ).toBeNull();
    expect(parseLatest({ version: "x", url: "https://github.com/llw2011/LazyAgents/releases/x" })).toBeNull();
    expect(parseLatest(null)).toBeNull();
  });
  test("available and required", () => {
    const latest = { version: "0.3.0", url: "https://agents.example.org/d", minVersion: "0.2.0" };
    expect(updateStateOf("0.1.0", latest)).toMatchObject({ available: true, required: true });
    expect(updateStateOf("0.2.5", latest)).toMatchObject({ available: true, required: false });
    expect(updateStateOf("0.3.0", latest)).toMatchObject({ available: false, required: false });
    expect(updateStateOf("0.1.0", null)).toMatchObject({ available: false, required: false });
  });
  test("notes become list lines", () => {
    expect(noteLines("## 0.2.0\n- Pastas\n* Pedidos\n\nTarefas longas")).toEqual([
      "Pastas",
      "Pedidos",
      "Tarefas longas",
    ]);
  });
});

describe("a quiet moment to update by itself", () => {
  const noon = new Date(2026, 10, 12, 12, 0);
  const at = (hour: number, minute = 0) => new Date(2026, 10, 12, hour, minute);
  /** Someone is at the computer, the site says a reload cuts nothing. */
  const inUse: UpdateMoment = { idleSecs: 5, cuts: false, unopened: false, busy: false, serverHere: false };
  const away: UpdateMoment = { ...inUse, idleSecs: 15 * 60 };

  test("any hour: nobody touched the computer for 15 minutes and the page would lose nothing", () => {
    expect(quietMoment(away, noon)).toBe(true);
    expect(quietMoment(inUse, noon)).toBe(false);
    expect(quietMoment({ ...away, idleSecs: 15 * 60 - 1 }, noon)).toBe(false);
    // A page that doesn't answer, and a system that doesn't say.
    expect(quietMoment({ ...away, cuts: null }, noon)).toBe(false);
    expect(quietMoment({ ...away, idleSecs: null }, noon)).toBe(false);
  });
  test("from 03:00 until 05:00: whoever is there, whether or not the page answers", () => {
    for (const moment of [inUse, { ...inUse, cuts: null }, { ...inUse, idleSecs: null }]) {
      expect(quietMoment(moment, at(2, 59))).toBe(false);
      expect(quietMoment(moment, at(3))).toBe(true);
      expect(quietMoment(moment, at(4, 59))).toBe(true);
      expect(quietMoment(moment, at(5))).toBe(false);
    }
  });
  test("just started at login, the window not opened yet: at once", () => {
    expect(quietMoment({ ...inUse, unopened: true }, noon)).toBe(true);
    expect(quietMoment({ ...inUse, unopened: true, cuts: null, idleSecs: null }, noon)).toBe(true);
  });
  test("never what would cut something: an agent's work here, or what the page is in the middle of", () => {
    for (const now of [noon, at(4)]) {
      for (const moment of [away, { ...away, unopened: true }, { ...away, serverHere: true }]) {
        expect(quietMoment({ ...moment, busy: true }, now)).toBe(false);
        expect(quietMoment({ ...moment, cuts: true }, now)).toBe(false);
      }
    }
  });
  test("with the server on this computer, only at night: others use it", () => {
    expect(quietMoment({ ...away, serverHere: true }, noon)).toBe(false);
    expect(quietMoment({ ...away, serverHere: true, unopened: true }, noon)).toBe(false);
    expect(quietMoment({ ...away, serverHere: true }, at(4))).toBe(true);
  });
  test("a version is tried again only once its wait is over; another one at once", () => {
    const now = noon.getTime();
    const last = { version: "1.2.0", next: now + TRY_EVERY_MS };
    expect(tryDue(null, "1.2.0", now)).toBe(true);
    expect(tryDue(last, "1.2.0", now)).toBe(false);
    expect(tryDue(last, "1.2.0", last.next)).toBe(true);
    expect(tryDue(last, "1.3.0", now)).toBe(true);
    // The clock was set back a year since.
    expect(tryDue(last, "1.2.0", now - 365 * 86_400_000)).toBe(true);
  });
  test("unset is on, a choice wins", () => {
    expect(autoUpdateOn(null)).toBe(true);
    expect(autoUpdateOn(false)).toBe(false);
    expect(autoUpdateOn(true)).toBe(true);
  });
});
