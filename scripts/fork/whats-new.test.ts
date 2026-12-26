import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  changeOf,
  groupReleases,
  lastSyncedUpstream,
  notMergedOf,
  readUpstreamFile,
  type UpstreamFile,
  type Words,
} from "./whats-new";

const ROOT = join(import.meta.dir, "../..");

const c = (date: string, subject: string, merged?: { date: string; subject: string }[]) => ({
  sha: subject,
  date,
  subject,
  ...(merged ? { merged: merged.map((m) => ({ sha: m.subject, ...m })) } : {}),
});

const said = (w: Words) => w.zh.trim() !== "" && w.en.trim() !== "";

describe("the phone's What's new", () => {
  test("commits group by release, newest first, with what isn't released yet on top", () => {
    const releases = groupReleases([
      c("2026-12-01", "fix(runner): one"),
      c("2026-12-02", "release: 0.0.1-beta.16 (mobile OTA)"),
      c("2026-12-03", "merge: sync upstream agentes.chat main through 006a278176 (911 commits)", [
        { date: "2026-11-01", subject: "feat(web): upstream's own" },
      ]),
      c("2026-12-04", "merge: feat/browser", [
        { date: "2026-12-03", subject: "feat(runner): browser" },
        { date: "2026-12-04", subject: "chore(deps): bump" },
      ]),
      c("2026-12-05", "chore(release): bump version to 0.0.1-beta.17"),
      c("2026-12-06", "mobile: 0.1.8 opens again"),
    ]);
    expect(releases.map((r) => r.version)).toEqual([null, "0.0.1-beta.17", "0.0.1-beta.16"]);
    expect(releases[0]).toEqual({
      version: null,
      date: "2026-12-06",
      changes: [{ date: "2026-12-06", kind: "mobile", text: "0.1.8 opens again" }],
    });
    expect(releases[1]?.changes).toEqual([
      { date: "2026-12-03", kind: "feat", scope: "runner", text: "browser" },
      {
        date: "2026-12-03",
        kind: "upstream",
        text: "sync upstream agentes.chat main through 006a278176 (911 commits)",
      },
    ]);
    expect(releases[2]?.note).toBe("0.0.1-beta.16 (mobile OTA)");
  });

  test("private addresses never reach the file", () => {
    expect(changeOf(c("2026-12-01", "fix: reach 192.168.10.248 again"))).toBeNull();
    expect(changeOf(c("2026-12-01", "fix: serve a.083848.xyz"))).toBeNull();
  });

  test("the app's What's new has the release being built: rerun whats-new.ts after the release commit", () => {
    const version = JSON.parse(readFileSync(join(ROOT, "apps/server/package.json"), "utf8")).version as string;
    const file = join(ROOT, "apps/mobile/src/features/me/fork-changes.json");
    const { releases } = JSON.parse(readFileSync(file, "utf8")) as { releases: { version: string | null }[] };
    // A release commit moves the version; the What's new the phone ships must be written after it (AGENTS.md › This fork).
    expect(releases.map((r) => r.version)).toContain(version);
  });

  test("the file the app ships has releases, each with its date", () => {
    const file = join(ROOT, "apps/mobile/src/features/me/fork-changes.json");
    const { releases } = JSON.parse(readFileSync(file, "utf8")) as {
      releases: { version: string | null; date: string }[];
    };
    expect(releases.length).toBeGreaterThan(0);
    for (const r of releases) expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("the fork from upstream, in What's new (scripts/fork/upstream.json)", () => {
  const file = readUpstreamFile();

  test("every difference, left-out feature, plan and reason says what and why, in Chinese and English", () => {
    for (const w of Object.values(file.labels)) expect(said(w)).toBe(true);
    for (const w of Object.values(file.plans)) expect(said(w)).toBe(true);
    expect(file.differences.length).toBeGreaterThan(0);
    for (const d of file.differences) expect(said(d.title) && said(d.text)).toBe(true);
    for (const d of file.dropped) expect(said(d.what) && said(d.why)).toBe(true);
    for (const r of Object.values(file.reasons)) {
      expect(Object.keys(file.plans)).toContain(r.plan);
      expect(said(r.why)).toBe(true);
    }
    for (const r of file.reviewed) {
      expect(r.sha).toMatch(/^[0-9a-f]{7,40}$/);
      expect(Object.keys(file.reasons)).toContain(r.reason);
      if (r.note) expect(said(r.note)).toBe(true);
    }
    for (const r of file.rules) expect(Object.keys(file.reasons)).toContain(r.reason);
    expect(said(file.pending.why)).toBe(true);
  });

  test("an upstream commit not merged gets its review's reason, a rule's, or not reviewed yet", () => {
    const upstream: UpstreamFile = {
      ...file,
      reviewed: [{ sha: "abc1234", reason: "apk" }],
    };
    const out = notMergedOf(
      [
        { sha: "abc1234def0", date: "2026-12-25", subject: "feat(mobile): a ring" },
        { sha: "bbb", date: "2026-12-25", subject: "chore(server): 0.1.37 (#3484)" },
        { sha: "ccc", date: "2026-12-25", subject: "fix(web): open agenteschat://x" },
      ],
      upstream,
      new Map([["abc1234def0", "v0.1.37"]]),
    );
    expect(out.map((n) => [n.reason, n.plan, n.release])).toEqual([
      ["apk", "apk", "v0.1.37"],
      ["version", "never", null],
      ["pending", "review", null],
    ]);
    expect(out[2]?.subject).toBe("fix(web): open [link]x");
  });

  test("the app's copy is this file's, and every upstream commit not merged has a plan and a reason", () => {
    const shipped = JSON.parse(readFileSync(join(ROOT, "apps/mobile/src/features/me/fork-changes.json"), "utf8"));
    expect(shipped.fork.synced).toEqual(file.synced);
    expect(shipped.fork.labels).toEqual(file.labels);
    expect(shipped.fork.plans).toEqual(file.plans);
    expect(shipped.fork.differences).toEqual(file.differences);
    expect(shipped.fork.dropped).toEqual(file.dropped.map(({ what, why }) => ({ what, why })));
    const unreviewed = (shipped.fork.notMerged as { sha: string; subject: string; reason: string }[])
      .filter((n) => n.reason === "pending")
      .map((n) => `${n.sha} ${n.subject}`);
    // Review them (AGENTS.md › This fork): each goes under reviewed in scripts/fork/upstream.json with its reason.
    expect(unreviewed).toEqual([]);
    for (const n of shipped.fork.notMerged as { why: Words }[]) expect(said(n.why)).toBe(true);
  });

  test("synced names the upstream commit the newest upstream sync merged", () => {
    // A checkout without the fork's history (a shallow clone) has nothing to hold it to.
    if (spawnSync("git", ["cat-file", "-e", `${file.synced.sha}^{commit}`], { cwd: ROOT }).status !== 0) return;
    const synced = lastSyncedUpstream(ROOT);
    if (synced) expect(synced.startsWith(file.synced.sha)).toBe(true);
  });
});
