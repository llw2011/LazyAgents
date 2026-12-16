import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  compareVersions,
  createServerUpdates,
  releasesOf,
  type ServerUpdateHost,
  UPDATER_LABEL,
  updaterPlist,
} from "../src/routes/app/server-updates";

const release = (tag: string, extra: Record<string, unknown> = {}) => ({
  tag_name: tag,
  prerelease: tag.includes("-"),
  published_at: "2026-11-21T08:00:00Z",
  assets: [{ name: "native.json" }, { name: "native.json.sig" }, { name: "x.tar.gz" }],
  ...extra,
});

function host(over: Partial<ServerUpdateHost> & { data?: string; script?: boolean; token?: boolean } = {}) {
  const data = over.data ?? mkdtempSync(join(tmpdir(), "la-upd-"));
  const pkg = mkdtempSync(join(tmpdir(), "la-pkg-"));
  if (over.script !== false) {
    mkdirSync(join(pkg, "bin"));
    writeFileSync(join(pkg, "bin", "update-native.sh"), "#!/bin/sh\n");
  }
  if (over.token !== false) writeFileSync(join(data, "ota-token"), "github_pat_fake\n");
  const calls: string[][] = [];
  const asked: { url: string; auth: string | null }[] = [];
  const h: ServerUpdateHost = {
    version: "0.0.1-beta.4",
    platform: "darwin",
    env: { AGENTES_SERVER_SERVICE: "launchd", LAZYAGENTS_DATA_DIR: data },
    packageDir: pkg,
    uid: 501,
    fetch: (async (url: string, init?: RequestInit) => {
      asked.push({ url, auth: new Headers(init?.headers).get("authorization") });
      return Response.json([release("v0.0.1-beta.4"), release("v0.0.1-beta.5"), release("desktop-latest")]);
    }) as typeof fetch,
    run: (cmd) => {
      calls.push(cmd);
      return { code: 0, out: "" };
    },
    ...over,
  };
  return { h, data, pkg, calls, asked };
}

describe("server updates by hand", () => {
  test("versions sort as semver, prereleases first", () => {
    expect(compareVersions("0.0.1-beta.10", "0.0.1-beta.2")).toBe(1);
    expect(compareVersions("0.0.1", "0.0.1-beta.9")).toBe(1);
    expect(compareVersions("0.0.2-beta.1", "0.0.1")).toBe(1);
    expect(compareVersions("0.0.1-beta.4", "0.0.1-beta.4")).toBe(0);
  });

  test("only v<semver> releases with a signed native.json, newest first; drafts never", () => {
    const list = releasesOf([
      release("v0.0.1-beta.2"),
      release("v0.0.1-beta.10"),
      release("desktop-latest"),
      release("v0.0.1-beta.3", { draft: true }),
      release("v0.0.1-beta.5", { assets: [{ name: "native.json" }] }),
      release("v0.0.1"),
    ]);
    expect(list.map((r) => r.version)).toEqual(["0.0.1", "0.0.1-beta.10", "0.0.1-beta.2"]);
    expect(list[1]?.prerelease).toBe(true);
    expect(releasesOf({ message: "Not Found" })).toEqual([]);
  });

  test("public releases ignore old local tokens and environment credentials", async () => {
    const { h, asked } = host();
    h.env.LAZYAGENTS_OTA_TOKEN = "ignored";
    const view = await createServerUpdates(h).view();
    expect(asked[0]?.url).toBe("https://api.github.com/repos/llw2011/LazyAgents/releases?per_page=30");
    expect(asked[0]?.auth).toBeNull();
    expect(view.blocked).toBeNull();
    expect(view.current).toBe("0.0.1-beta.4");
    expect(view.releases.map((r) => r.version)).toEqual(["0.0.1-beta.5", "0.0.1-beta.4"]);
    expect(JSON.stringify(view)).not.toContain("github_pat_fake");
  });

  test("a launchd service with the script can update without a token", async () => {
    expect((await createServerUpdates(host({ env: {} }).h).view()).blocked).toBe("not_service");
    expect((await createServerUpdates(host({ platform: "linux" }).h).view()).blocked).toBe("not_service");
    expect((await createServerUpdates(host({ script: false }).h).view()).blocked).toBe("no_script");
    expect((await createServerUpdates(host({ token: false }).h).view()).blocked).toBeNull();
    const down = host({ fetch: (async () => new Response("", { status: 502 })) as unknown as typeof fetch }).h;
    expect((await createServerUpdates(down).view()).blocked).toBe("unreachable");
  });

  test("installing loads a launchd job of its own that runs the script for that version", async () => {
    const { h, data, pkg, calls } = host();
    await createServerUpdates(h).start("0.0.1-beta.5");
    const plist = readFileSync(join(data, "updates", `${UPDATER_LABEL}.plist`), "utf8");
    expect(plist).toContain(`<string>${join(pkg, "bin", "update-native.sh")}</string>`);
    expect(plist).toContain("<string>--version</string>\n    <string>0.0.1-beta.5</string>");
    expect(plist).toContain(`<string>${data}</string>`);
    expect(plist).toContain("<key>LC_ALL</key><string>en_US.UTF-8</string>");
    expect(calls).toContainEqual(["launchctl", "bootout", `gui/501/${UPDATER_LABEL}`]);
    expect(calls).toContainEqual([
      "launchctl",
      "bootstrap",
      "gui/501",
      join(data, "updates", `${UPDATER_LABEL}.plist`),
    ]);
    expect(readFileSync(join(data, "logs", "update.log"), "utf8")).toContain("Update to 0.0.1-beta.5 asked");
  });

  test("never a version that isn't released, the one running, a made-up string or a second update", async () => {
    const u = createServerUpdates(host().h);
    await expect(u.start("0.0.1-beta.9")).rejects.toThrow("No such release");
    await expect(u.start("0.0.1-beta.4")).rejects.toThrow("Already on this version");
    await expect(u.start("1.0.0; rm -rf ~")).rejects.toThrow("Not a version");
    const busy = host({ run: () => ({ code: 0, out: "\tstate = running\n" }) }).h;
    await expect(createServerUpdates(busy).start("0.0.1-beta.5")).rejects.toThrow("already running");
    expect((await createServerUpdates(busy).view()).updating).toBe(true);
  });

  test("the plist escapes what it writes", () => {
    const text = updaterPlist({ script: "/a&b/<x>.sh", version: "0.0.1", data: "/d", log: "/d/l" });
    expect(text).toContain("<string>/a&amp;b/&lt;x&gt;.sh</string>");
  });
});
