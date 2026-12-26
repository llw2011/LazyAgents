import { describe, expect, test } from "bun:test";
import { DOWNLOAD_URL } from "@agenteschat/i18n/docs";
import { HELP_PAGES } from "@agenteschat/i18n/help";
import { helpLinkTarget, LOCAL_HELP_PAGES, releaseHeading } from "../../src/features/me/help-logic";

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
