import { expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { checkedPaths, releaseFiles, sameFiles } from "./release-assets";

const root = resolve(import.meta.dir, "../..");
const script = "apps/desktop/scripts/macos-sidecars.sh";
type Step = { name?: string; uses?: string; run?: string; if?: string; with?: { name?: string } };
type Job = { steps: Step[]; if?: string };

function workflow(file: string) {
  return Bun.YAML.parse(readFileSync(join(root, ".github/workflows", file), "utf8")) as {
    on: { push: { branches: string[] } };
    jobs: Record<string, Job>;
  };
}

test("both Mac builds prepare and verify sidecars through the same entry point", () => {
  for (const file of ["desktop.yml", "fork-release.yml"]) {
    const commands = Object.values(workflow(file).jobs).flatMap((job) => job.steps.map((step) => step.run ?? ""));
    expect(commands.filter((s) => s.includes(`bash ${script} prepare`))).toHaveLength(1);
    expect(commands.filter((s) => s.includes(`bash ${script} verify "$APP"`))).toHaveLength(1);
  }
});

test("candidate builds exercise signing and use only the desktop-server artifact; publishing requires a tag", () => {
  const { on, jobs } = workflow("fork-release.yml");
  expect(on.push.branches).toContain("release-check");
  if (!jobs.server || !jobs.macos || !jobs.publish) throw new Error("Missing release job");
  const steps = [...jobs.server.steps, ...jobs.macos.steps];
  expect(steps.filter((s) => s.uses?.startsWith("actions/upload-artifact@")).map((s) => s.with?.name)).toEqual([
    "desktop-server",
  ]);
  const writes = steps.filter((s) => /gh release (upload|create|edit)/.test(s.run ?? ""));
  expect(writes).toHaveLength(2);
  for (const step of writes) expect(step.if).toBe("github.ref_type == 'tag'");
  expect(jobs.publish.if).toBe("github.ref_type == 'tag'");
  for (const job of [jobs.server, jobs.macos]) {
    expect(job.steps.some((s) => !s.if && s.run?.includes("minisign-verify.ts"))).toBe(true);
  }
});

test("only a scanned public source can build and only allowlisted assets can ship", () => {
  const { jobs } = workflow("fork-release.yml");
  expect(jobs.meta?.if).toContain("github.repository == 'llw2011/LazyAgents'");
  expect(jobs.meta?.if).toContain("github.event.repository.visibility == 'public'");
  const yaml = readFileSync(join(root, ".github/workflows/fork-release.yml"), "utf8");
  expect(yaml).not.toMatch(/git log|out\/\*|--generate-notes|--notes-file .*git/);
  expect(yaml).toContain("python3 scripts/fork/public-source.py --release");
  expect(yaml).toContain("raw.githubusercontent.com/$GITHUB_REPOSITORY/$TAG/NOTICE");
  for (const group of ["server", "macos", "draft"]) expect(yaml).toContain(`release-assets.ts ${group} `);
  expect(yaml.match(/gh release upload "\$TAG" "\$@"/g)).toHaveLength(2);
});

test("reject extra, missing, empty and linked release files, including files left on a draft", () => {
  const dir = mkdtempSync(join(tmpdir(), "lazyagents-assets-"));
  try {
    const { server, macos } = releaseFiles("1.2.3");
    expect(server).toHaveLength(13);
    expect(macos).toHaveLength(4);
    const all = [...server, ...macos];
    expect(() => sameFiles([...all, "notes.log"], all)).toThrow();
    expect(() => sameFiles([...server, ...server.slice(0, 4)], all)).toThrow();
    for (const name of server) writeFileSync(join(dir, name), "fixture");
    expect(checkedPaths(dir, server)).toHaveLength(13);
    const extra = join(dir, ".env");
    writeFileSync(extra, "fake");
    expect(() => checkedPaths(dir, server)).toThrow();
    rmSync(extra);
    const manifest = join(dir, "native.json");
    writeFileSync(manifest, "");
    expect(() => checkedPaths(dir, server)).toThrow();
    rmSync(manifest);
    expect(() => checkedPaths(dir, server)).toThrow();
    if (process.platform !== "win32") {
      symlinkSync("install.sh", manifest);
      expect(() => checkedPaths(dir, server)).toThrow();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("every native release must boot the packaged server before signing or uploading", () => {
  const steps = workflow("fork-release.yml").jobs.server?.steps ?? [];
  const build = steps.findIndex((s) => s.run?.includes("native-package.ts packages"));
  const check = steps.findIndex((s) => s.run === 'bun scripts/fork/check-native.ts "$RUNNER_TEMP/native" "$VERSION"');
  expect(build).toBeGreaterThanOrEqual(0);
  expect(check).toBeGreaterThan(build);
  expect(steps[check]).not.toHaveProperty("if");
  expect(steps[check]).not.toHaveProperty("continue-on-error");
  expect(steps.findIndex((s) => s.run?.includes("tauri signer sign"))).toBeGreaterThan(check);
  expect(steps.findIndex((s) => s.run?.includes("gh release upload"))).toBeGreaterThan(check);
});

test.skipIf(process.platform !== "linux")(
  "native check rejects startup, identity and database failures",
  () => {
    const dir = mkdtempSync(join(tmpdir(), "lazyagents native check "));
    const version = "1.2.3-beta.4";
    const launcher = join(dir, "lazyagents", version, "bin/lazyagents-server");
    mkdirSync(dirname(launcher), { recursive: true });
    const check = (fault: string) => {
      writeFileSync(
        launcher,
        `#!${process.execPath}
const fault = ${JSON.stringify(fault)};
if (fault === "startup") process.exit(1);
const version = "${version}";
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(req) {
  if (new URL(req.url).pathname !== "/api/health") return new Response(null, {status: 404});
  return Response.json({ status: "ok", database: fault === "db" ? "down" : "ok", version: fault === "version" ? "old" : version });
}});
const pid = fault === "pid" ? -1 : process.pid;
await Bun.write(process.argv[3] + "/server.json", JSON.stringify({pid, version, url: "http://127.0.0.1:" + server.port}));
process.stdin.on("end", () => process.exit(0)).resume();
`,
      );
      chmodSync(launcher, 0o755);
      const pack = Bun.spawnSync(["tar", "-czf", `lazyagents-native-${version}-linux-x64.tar.gz`, "lazyagents"], {
        cwd: dir,
      });
      expect(pack.success).toBe(true);
      return Bun.spawnSync([process.execPath, "scripts/fork/check-native.ts", dir, version], { cwd: root }).exitCode;
    };
    try {
      expect(check("")).toBe(0);
      for (const fault of ["startup", "pid", "db", "version"]) expect(check(fault)).not.toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  15_000,
);

test.skipIf(process.platform === "win32")(
  "bundle check rejects a missing helper, missing architecture or bad signature",
  () => {
    const dir = mkdtempSync(join(tmpdir(), "lazyagents mac check "));
    const put = (path: string, contents: string) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, contents);
      chmodSync(path, 0o755);
    };
    const app = join(dir, "LazyAgents.app");
    const bin = join(app, "Contents/MacOS");
    const helper = join(bin, "agent-desktop-macos-helper");
    const check = (fault = "") =>
      Bun.spawnSync(["bash", script, "verify", app], {
        cwd: root,
        env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, FAULT: fault },
      }).exitCode;
    try {
      // Match Apple's argument order and reject the selected fixture as the actual tools would.
      put(
        join(dir, "lipo"),
        '#!/bin/sh\n[ -x "$1" ] && [ "$2 $3 $4" = "-verify_arch arm64 x86_64" ] && [ "$FAULT" != arch ]\n',
      );
      put(join(dir, "codesign"), '#!/bin/sh\n[ "$FAULT" != signature ]\n');
      for (const name of ["agentes-runner", "agent-browser", "agent-desktop", "agent-desktop-macos-helper"]) {
        put(join(bin, name), "#!/bin/sh\nexit 0\n");
      }
      for (const name of [
        "LICENSE",
        "NOTICE",
        "server/native.js",
        "web/index.html",
        "licenses/agent-desktop/LICENSE",
        "licenses/agent-browser/LICENSE",
        "licenses/bun/LICENSE.md",
      ]) {
        put(join(app, "Contents/Resources", name), "fixture");
      }
      expect(check()).toBe(0);
      expect(check("arch")).not.toBe(0);
      expect(check("signature")).not.toBe(0);
      rmSync(helper);
      expect(check()).not.toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
