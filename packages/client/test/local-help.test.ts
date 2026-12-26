import { describe, expect, test } from "bun:test";
import { DOWNLOAD_URL } from "@agenteschat/i18n/docs";
import { HELP_PAGES } from "@agenteschat/i18n/help";
import {
  FORK_CHANGES,
  FORK_PARTS,
  type ForkFromUpstream,
  type ForkNotMerged,
  type ForkPlan,
  forkWords,
  helpLinkTarget,
  isForkPart,
  LOCAL_HELP_PAGES,
  notMergedByReason,
  releaseHeading,
} from "../src/lib/local-help";

describe("Help center and What's new, in the app", () => {
  test("every page but the Cloud's is listed, in the site's order", () => {
    expect(LOCAL_HELP_PAGES[0]).toBe("overview");
    expect(LOCAL_HELP_PAGES).not.toContain("workspace-computer");
    expect(LOCAL_HELP_PAGES.length).toBe(Object.values(HELP_PAGES).filter((e) => e !== "cloud").length);
  });

  test("a page's links open another page here, a web page outside, or stay words", () => {
    expect(helpLinkTarget("/help/memory#folders")).toEqual({ kind: "page", slug: "memory", section: "folders" });
    expect(helpLinkTarget("/help/import")).toEqual({ kind: "page", slug: "import" });
    expect(helpLinkTarget("/help/nope")).toEqual({ kind: "none" });
    expect(helpLinkTarget("/download")).toEqual({ kind: "web", href: DOWNLOAD_URL });
    expect(helpLinkTarget("/docs/self-hosting")).toEqual({ kind: "page", slug: "install-on-a-server" });
    expect(helpLinkTarget("https://tailscale.com/download")).toEqual({
      kind: "web",
      href: "https://tailscale.com/download",
    });
  });

  test("a release's heading is its version, main for what isn't released", () => {
    expect(releaseHeading({ version: "0.0.1-beta.23", date: "2026-12-24", changes: [] })).toBe(
      "0.0.1-beta.23 · 2026-12-24",
    );
    expect(releaseHeading({ version: null, date: "2026-12-25", changes: [] })).toBe("main · 2026-12-25");
  });
});

describe("the fork's words and what is not merged", () => {
  const w = (en: string) => ({ en, zh: `${en} 中文` });
  const n = (sha: string, reason: string, plan: ForkPlan): ForkNotMerged => ({
    sha,
    date: "2026-12-01",
    subject: sha,
    reason,
    plan,
    why: w(reason),
    release: null,
  });

  test("Chinese reads the zh words, every other language the en words", () => {
    expect(forkWords(w("Hi"), "zh-Hans")).toBe("Hi 中文");
    expect(forkWords(w("Hi"), "ZH-tw")).toBe("Hi 中文");
    expect(forkWords(w("Hi"), "pt-BR")).toBe("Hi");
  });

  test("commits group by reason, and the groups by plan: what needs a decision first, merge last", () => {
    const fork = {
      notMerged: [
        n("a", "r-merge", "merge"),
        n("b", "r-apk", "apk"),
        n("c", "r-merge", "merge"),
        n("d", "r-review", "review"),
      ],
    } as ForkFromUpstream;
    const groups = notMergedByReason(fork);
    expect(groups.map((g) => [g.plan, g.commits.map((c) => c.sha)])).toEqual([
      ["review", ["d"]],
      ["apk", ["b"]],
      ["merge", ["a", "c"]],
    ]);
  });

  test("the shipped file has releases newest first and the parts of Fork from upstream", () => {
    expect(FORK_CHANGES.releases.length).toBeGreaterThan(0);
    expect(FORK_PARTS.every(isForkPart)).toBe(true);
    expect(isForkPart("nope")).toBe(false);
  });
});
