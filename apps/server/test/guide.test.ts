import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/app";

describe("GET /docs/self-hosting", () => {
  const dir = mkdtempSync(join(tmpdir(), "guide-"));
  writeFileSync(join(dir, "index.html"), '<!doctype html><div id="root"></div>');
  const app = createApp({ edition: "selfhost", version: "1", modules: [], pingDatabase: async () => {}, webDir: dir });

  test("serves SELF_HOSTING.md as a page without signing in, with the sections the links name", async () => {
    const res = await app.request("/docs/self-hosting");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toStartWith("text/html");
    const html = await res.text();
    expect(html).toContain("<h1");
    expect(html).toContain("Self-hosting LazyAgents");
    for (const id of ["computers", "data", "backups"]) expect(html).toMatch(new RegExp(`id="${id}"`));
    expect(html).not.toContain("github.com/llw2011/LazyAgents/blob/");
  });

  test("runs only its own script, by hash, and loads nothing else", async () => {
    const res = await app.request("/docs/self-hosting");
    const csp = res.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  test("an address with an anchor is the same page", async () => {
    expect((await app.request("/docs/self-hosting#computers")).status).toBe(200);
  });

  test("cleanup", () => rmSync(dir, { recursive: true, force: true }));
});
