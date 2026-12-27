import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { latestJson } from "./latest-json";
import { checkCandidate, checkedPaths, releaseFiles, sameFiles, verifyUploaded } from "./release-assets";

const root = resolve(import.meta.dir, "../..");
const script = "apps/desktop/scripts/macos-sidecars.sh";
type Step = { name?: string; uses?: string; run?: string; if?: string; with?: { name?: string } };
type Job = { steps: Step[]; if?: string };

function workflow(file: string) {
  return Bun.YAML.parse(readFileSync(join(root, ".github/workflows", file), "utf8")) as {
    on: Record<string, unknown>;
    permissions: Record<string, string>;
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

test("only the private signer has secrets and only the explicit public publisher can write", () => {
  for (const file of ["fork-release.yml", "fork-sign.yml", "fork-publish.yml"]) {
    const yaml = readFileSync(join(root, ".github/workflows", file), "utf8");
    const { on, permissions } = workflow(file);
    expect(Object.keys(on)).toEqual(["workflow_dispatch"]);
    expect(permissions.contents).toBe(file === "fork-publish.yml" ? "write" : "read");
    expect(yaml).toContain("github.ref == 'refs/heads/main'");
    expect(yaml).toContain("github.actor == github.repository_owner");
    if (file === "fork-sign.yml") {
      expect(yaml).toContain("visibility == 'private'");
      expect(yaml).toContain("secrets.TAURI_SIGNING_PRIVATE_KEY");
      expect(yaml.indexOf("candidate.py")).toBeLessThan(yaml.indexOf("tauri signer sign"));
      expect(yaml.indexOf("candidate.py")).toBeLessThan(yaml.indexOf("windows-authenticode.sh sign"));
      expect(yaml).toContain("secrets.WINDOWS_PFX_BASE64");
      expect(yaml).toContain("secrets.WINDOWS_PFX_PASSWORD");
    } else {
      expect(yaml).toContain("visibility == 'public'");
      expect(yaml).not.toMatch(/secrets\.|TAURI_SIGNING|WINDOWS_PFX/);
    }
    if (file !== "fork-release.yml") {
      expect(yaml).toContain("candidate.py");
      expect(yaml).toContain("minisign-verify.ts");
    }
  }
  const { jobs } = workflow("fork-release.yml");
  if (!jobs.server || !jobs.macos || !jobs.windows || jobs.publish) throw new Error("Unexpected release job");
  const steps = [...jobs.server.steps, ...jobs.macos.steps, ...jobs.windows.steps];
  expect(steps.filter((s) => s.uses?.startsWith("actions/upload-artifact@")).map((s) => s.with?.name)).toEqual([
    `unsigned-server-\${{ github.run_attempt }}`,
    `desktop-server-\${{ github.run_attempt }}`,
    `unsigned-macos-\${{ github.run_attempt }}`,
    `unsigned-windows-\${{ github.run_attempt }}`,
  ]);
  expect(steps.filter((s) => /gh release (upload|create|edit)/.test(s.run ?? ""))).toHaveLength(0);
});

test("only a scanned public source can build and only allowlisted assets can ship", () => {
  const { jobs } = workflow("fork-release.yml");
  expect(jobs.meta?.if).toContain("github.repository == 'llw2011/LazyAgents'");
  const yaml = readFileSync(join(root, ".github/workflows/fork-release.yml"), "utf8");
  expect(yaml).toContain("scripts/fork/public-source.py --release");
  const publish = readFileSync(join(root, ".github/workflows/fork-publish.yml"), "utf8");
  expect(publish).toContain("raw.githubusercontent.com/$GITHUB_REPOSITORY/$TAG/NOTICE");
  expect(publish).not.toMatch(/git log|out\/\*|--generate-notes/);
  for (const group of ["server", "macos", "windows", "uploaded"])
    expect(publish).toContain(`release-assets.ts ${group} `);
  expect(publish.lastIndexOf("minisign-verify.ts")).toBeLessThan(publish.indexOf("git/refs"));
  expect(publish.indexOf("release-assets.ts uploaded")).toBeLessThan(publish.indexOf("--draft=false"));
  expect(publish.indexOf("--draft=false")).toBeLessThan(publish.indexOf("upload desktop-latest"));
});

test("reject candidate corruption and a draft containing different bytes", () => {
  const dir = mkdtempSync(join(tmpdir(), "lazyagents-candidate-"));
  try {
    const version = "1.2.3";
    const digest = createHash("sha256").update("fixture").digest("hex");
    const assets = [];
    for (const [group, names] of Object.entries(releaseFiles(version))) {
      mkdirSync(join(dir, group));
      for (const name of names) {
        writeFileSync(join(dir, group, name), "fixture");
        assets.push({ name, digest: `sha256:${digest}`, size: 7, state: "uploaded" });
      }
    }
    verifyUploaded(dir, version, assets);
    const mac = join(dir, "macos");
    const name = "lazyagents_1.2.3_universal.dmg";
    writeFileSync(join(mac, name), "changed");
    expect(() => verifyUploaded(dir, version, assets)).toThrow();
    rmSync(join(mac, "lazyagents_1.2.3_universal.app.tar.gz.sig"));
    writeFileSync(join(mac, `${name}.sha256`), `${digest}  ${name}\n`);
    expect(() => checkCandidate(mac, version, "macos")).toThrow();
    writeFileSync(join(mac, name), "fixture");
    expect(checkCandidate(mac, version, "macos")).toHaveLength(3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("reject extra, missing, empty and linked release files, including files left on a draft", () => {
  const dir = mkdtempSync(join(tmpdir(), "lazyagents-assets-"));
  try {
    const { server, macos, windows } = releaseFiles("1.2.3");
    expect(server).toHaveLength(13);
    expect(macos).toHaveLength(4);
    expect(windows).toHaveLength(3);
    const all = [...server, ...macos, ...windows];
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
  expect(steps.findIndex((s) => s.run?.includes("release-assets.ts unsigned-server"))).toBeGreaterThan(check);
  expect(steps.findIndex((s) => s.uses?.includes("upload-artifact"))).toBeGreaterThan(check);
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

test("the release has exactly 20 assets and the Windows installer is named for x64", () => {
  const files = releaseFiles("1.2.3");
  expect(Object.values(files).flat()).toHaveLength(20);
  expect(files.windows).toEqual([
    "lazyagents_1.2.3_x64-setup.exe",
    "lazyagents_1.2.3_x64-setup.exe.sha256",
    "lazyagents_1.2.3_x64-setup.exe.sig",
  ]);
});

test("the Windows job builds the baseline x64 runner and an installer without credentials", () => {
  const job = workflow("fork-release.yml").jobs.windows;
  const yaml = JSON.stringify(job);
  expect(job?.if).toBeUndefined();
  expect(yaml).toContain("windows-latest");
  expect(yaml).toContain("bun-windows-x64-baseline");
  expect(yaml).toContain("agentes-runner-$TRIPLE.exe");
  expect(yaml).toContain("win32-x64");
  expect(yaml).toContain("fetch-agent-desktop.ts");
  expect(yaml).toContain(`desktop-server-\${{ github.run_attempt }}`);
  expect(yaml).toContain("server-smoke.ts");
  expect(yaml).toContain("createUpdaterArtifacts = false");
  expect(yaml).toContain("--config src-tauri/tauri.native.conf.json");
  expect(yaml).toContain("release-assets.ts unsigned-windows");
  expect(yaml).not.toMatch(/secrets\.|TAURI_SIGNING/);
  const conf = JSON.parse(readFileSync(join(root, "apps/desktop/src-tauri/tauri.conf.json"), "utf8"));
  expect(conf.bundle.externalBin).toContain("binaries/agentes-runner");
});

test("latest.json offers the signed Windows installer to both updater platform keys", () => {
  const json = latestJson({ version: "1.2.3", signature: "mac", windowsSignature: " win\n" });
  const url = "https://github.com/llw2011/LazyAgents/releases/download/v1.2.3/lazyagents_1.2.3_x64-setup.exe";
  for (const key of ["windows-x86_64", "windows-x86_64-nsis"]) {
    expect(json.platforms[key]).toEqual({ signature: "win", url });
  }
  expect(json.platforms["darwin-aarch64"]?.signature).toBe("mac");
  expect(Object.keys(latestJson({ version: "1.2.3", signature: "mac" }).platforms)).toHaveLength(4);
  expect(() => latestJson({ version: "1.2.3", signature: "mac", windowsSignature: " " })).toThrow();
});

test("the publisher attaches the Authenticode block and signs the installer before any Git ref", () => {
  const yaml = readFileSync(join(root, ".github/workflows/fork-publish.yml"), "utf8");
  expect(yaml.indexOf("windows-authenticode.sh attach")).toBeLessThan(
    yaml.indexOf('minisign-verify.ts "$PUBKEY" "$EXE"'),
  );
  expect(yaml.indexOf('minisign-verify.ts "$PUBKEY" "$EXE"')).toBeLessThan(yaml.indexOf("git/refs"));
  expect(yaml).toContain("--windows-sig");
});

test.skipIf(process.platform === "win32")(
  "Authenticode script needs the secrets, signs, rebuilds the same bytes and rejects the wrong signer",
  () => {
    const dir = mkdtempSync(join(tmpdir(), "lazyagents authenticode "));
    const sh = "scripts/fork/windows-authenticode.sh";
    const exe = join(dir, "win", "lazyagents_1.2.3_x64-setup.exe");
    const log = join(dir, "calls.log");
    mkdirSync(dirname(exe), { recursive: true });
    // A stand-in for osslsigncode: "signing" appends a marker; verify prints what the real tool prints.
    writeFileSync(
      join(dir, "osslsigncode"),
      `#!/bin/sh
echo "$@" >> "${log}"
all=" $* "
cmd=$1; shift
while [ $# -gt 0 ]; do case $1 in -in) in=$2;; -out) out=$2;; -sigin) sigin=$2;; esac; shift; done
case $cmd in
  sign) case "$FAULT" in notime) case "$all" in *" -t "*) exit 1;; esac;; esac; cp "$in" "$out"; echo SIGNED >> "$out" ;;
  extract-signature) echo SIGNED > "$out" ;;
  attach-signature) cp "$in" "$out"; cat "$sigin" >> "$out" ;;
  verify) echo "Current message digest    : AA"; echo "Calculated message digest : AA"
    echo "Subject: /\${SIGNER:-CN=LazyAgents (self-signed)}"; exit 1 ;;
esac
`,
    );
    chmodSync(join(dir, "osslsigncode"), 0o755);
    const run = (args: string[], env: Record<string, string> = {}) =>
      Bun.spawnSync(["bash", sh, ...args], {
        cwd: root,
        env: { PATH: `${dir}:${process.env.PATH}`, RUNNER_TEMP: dir, ...env },
      });
    const secrets = { WINDOWS_PFX_BASE64: Buffer.from("pfx").toString("base64"), WINDOWS_PFX_PASSWORD: "pw" };
    try {
      writeFileSync(exe, "UNSIGNED\n");
      const missing = run(["sign", join(dir, "win"), "1.2.3", join(dir, "out.b64")]);
      expect(missing.exitCode).not.toBe(0);
      expect(missing.stderr.toString()).toContain("WINDOWS_PFX_BASE64");
      const done = run(["sign", join(dir, "win"), "1.2.3", join(dir, "out.b64")], secrets);
      expect(done.exitCode).toBe(0);
      expect(readFileSync(exe, "utf8")).toBe("UNSIGNED\nSIGNED\n");
      expect(readFileSync(`${exe}.sha256`, "utf8")).toContain(
        `${createHash("sha256").update("UNSIGNED\nSIGNED\n").digest("hex")}  lazyagents_1.2.3_x64-setup.exe`,
      );
      expect(readFileSync(log, "utf8")).toContain("-h sha256");
      expect(readdirSync(join(dir, "win")).sort()).toEqual([`${basename(exe)}`, `${basename(exe)}.sha256`]);
      expect(readdirSync(dir).filter((f) => f.endsWith(".pfx"))).toEqual([]);
      // The publisher side: the unsigned file plus the block gives the same bytes as the signer made.
      writeFileSync(exe, "UNSIGNED\n");
      const attach = run(["attach", join(dir, "win"), "1.2.3"], {
        AUTHENTICODE: readFileSync(join(dir, "out.b64"), "utf8"),
      });
      expect(attach.exitCode).toBe(0);
      expect(readFileSync(exe, "utf8")).toBe("UNSIGNED\nSIGNED\n");
      // No timestamp server: sign anyway, with a warning.
      writeFileSync(exe, "UNSIGNED\n");
      const late = run(["sign", join(dir, "win"), "1.2.3", join(dir, "out.b64")], { ...secrets, FAULT: "notime" });
      expect(late.exitCode).toBe(0);
      expect(late.stdout.toString()).toContain("::warning::");
      // Another signer is rejected.
      expect(run(["verify", exe], { SIGNER: "CN=Someone else" }).exitCode).not.toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
