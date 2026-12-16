import { describe, expect, test } from "bun:test";
import {
  archParam,
  autoUpdateOn,
  compareVersions,
  installNight,
  isNewer,
  latestOf,
  noteLines,
  parseLatest,
  releaseUrl,
  targetParam,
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

describe("night install", () => {
  test("only from 03:00 until 05:00, one key per night", () => {
    expect(installNight(new Date(2026, 10, 12, 2, 59))).toBeNull();
    expect(installNight(new Date(2026, 10, 12, 3, 0))).toBe("2026-11-12");
    expect(installNight(new Date(2026, 10, 12, 4, 59))).toBe("2026-11-12");
    expect(installNight(new Date(2026, 10, 12, 5, 0))).toBeNull();
  });
  test("unset is on, a choice wins", () => {
    expect(autoUpdateOn(null)).toBe(true);
    expect(autoUpdateOn(false)).toBe(false);
    expect(autoUpdateOn(true)).toBe(true);
  });
});
