import { afterAll, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dirs: string[] = [];
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

const script = readFileSync(join(import.meta.dir, "update-native.sh"), "utf8");
// Exercise the shipped functions with stand-ins for launchd and process waiting. No real service is stopped.
const functions = script.slice(script.indexOf("replace_launcher() {"), script.indexOf("\n# Prepare the next"));
function run(lock: unknown, command: string, env: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "lazyagents-update-test-"));
  dirs.push(dir);
  writeFileSync(join(dir, "server.lock"), JSON.stringify(lock));
  const result = Bun.spawnSync(["bash", "--noprofile", "--norc", "-s"], {
    env: {
      ...process.env,
      BUN: process.execPath.replaceAll("\\", "/"),
      DATA: dir.replaceAll("\\", "/"),
      WORK: dir.replaceAll("\\", "/"),
      DOMAIN: "test",
      LABEL: "test",
      HEALTH_WAIT: "2",
      ...env,
    },
    stdin: Buffer.from(`set -eu
die() { printf '%s\n' "$*" >&2; exit 1; }
launchctl() {
  echo "launchctl $1"
  if [ "\${FAIL_STOP:-0}" = 1 ]; then [ "$1" = print ]; return; fi
  if [ "\${REMOVE_LOCK:-0}" = 1 ]; then rm -f "$DATA/server.lock"; fi
}
kill() { [ "$2" = 123 ] && [ ! -f "$DATA/stopped" ]; }
sleep() { echo waited; touch "$DATA/stopped"; }
curl() { printf '%s' "$HEALTH_JSON"; }
${functions}
${command}
`),
  });
  return { code: result.exitCode, out: result.stdout.toString(), err: result.stderr.toString() };
}

test.skipIf(process.platform !== "darwin")(
  "replacing the launcher's array entry preserves all service arguments",
  () => {
    const args = ["/old package/bin/lazyagents-server", "--data", '/Users/test/My "server" & data'];
    const launcher = "/new package/bin/lazyagents-server";
    const r = run(
      { pid: 999 },
      `/usr/bin/plutil -create xml1 "$WORK/service.plist"
/usr/bin/plutil -insert Label -string test-service "$WORK/service.plist"
/usr/bin/plutil -insert ProgramArguments -json "$INITIAL_ARGS" "$WORK/service.plist"
replace_launcher "$WORK/service.plist" "$NEXT_LAUNCHER"
/usr/bin/plutil -convert json -o - "$WORK/service.plist"`,
      { INITIAL_ARGS: JSON.stringify(args), NEXT_LAUNCHER: launcher },
    );
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toEqual({ Label: "test-service", ProgramArguments: [launcher, ...args.slice(1)] });
  },
);

test("waits for the JSON lock's process even when shutdown removes the file first", () => {
  const r = run({ pid: 123, mode: "server" }, "stop_service\necho stopped", { REMOVE_LOCK: "1" });
  expect(r.code).toBe(0);
  expect(r.out).toContain("launchctl bootout\nwaited\nstopped");
});

test("an invalid PID never stops the service or reaches the database step", () => {
  for (const pid of [0, -1, "123", null]) {
    const r = run({ pid }, "stop_service\necho copy-database");
    expect(r.code).toBe(1);
    expect(r.out).not.toContain("launchctl");
    expect(r.out).not.toContain("copy-database");
  }
});

test("a launchd refusal stops the update before copying the database", () => {
  const r = run({ pid: 123 }, "stop_service\necho copy-database", { FAIL_STOP: "1" });
  expect(r.code).toBe(1);
  expect(r.err).toContain("launchd could not stop");
  expect(r.out).not.toContain("copy-database");
});

test("a stale lock's dead process does not delay the update", () => {
  const r = run({ pid: 999 }, "stop_service\necho stopped");
  expect(r.code).toBe(0);
  expect(r.out).not.toContain("waited");
  expect(r.out).toContain("stopped");
});

test("health must name the expected version and a healthy database", () => {
  for (const health of [
    { status: "ok", database: "ok", version: "0.0.1-beta.1" },
    { status: "degraded", database: "unreachable", version: "0.0.1-beta.2" },
    {},
  ]) {
    expect(run({ pid: 999 }, 'healthy "0.0.1-beta.2"', { HEALTH_JSON: JSON.stringify(health) }).code).toBe(1);
  }
  expect(
    run({ pid: 999 }, 'healthy "0.0.1-beta.2"', {
      HEALTH_JSON: JSON.stringify({ status: "ok", database: "ok", version: "0.0.1-beta.2" }),
    }).code,
  ).toBe(0);
});

// The runner this Mac installed from the script follows the server's update (update_runner).
function runnerCase(config: Record<string, unknown>, opts: { dotEnv?: string; same?: boolean } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "lazyagents-runner-test-"));
  dirs.push(dir);
  const data = join(dir, "data");
  const pkg = join(dir, "pkg");
  const home = join(dir, "runner");
  for (const d of [data, join(pkg, "web", "runner"), home]) mkdirSync(d, { recursive: true });
  const bundle = "#!/usr/bin/env node\n// agentes-runner new\n";
  writeFileSync(join(data, ".env"), opts.dotEnv ?? "PORT=4310\n");
  writeFileSync(join(pkg, "web", "runner", "agentes-runner.mjs"), bundle);
  writeFileSync(join(home, "agentes-runner.mjs"), opts.same ? bundle : "old\n");
  writeFileSync(join(home, "config.json"), JSON.stringify(config));
  const posix = (p: string) => p.replaceAll("\\", "/");
  const r = run({ pid: 999 }, 'say() { printf "%s\\n" "$*"; }\nupdate_runner\ncat "$RUNNER_SCRIPT"', {
    DATA: posix(data),
    NEWPKG: posix(pkg),
    NEW: "0.0.1-beta.16",
    RUNNER_SCRIPT: posix(join(home, "agentes-runner.mjs")),
    RUNNER_HOME: posix(home),
    RUNNER_PLIST: posix(join(dir, "none.plist")),
  });
  const previous = join(home, "agentes-runner.mjs.previous");
  return {
    ...r,
    replaced: r.out.includes("// agentes-runner new") && !opts.same,
    previous: existsSync(previous) ? readFileSync(previous, "utf8") : null,
  };
}

test("the script runner of this server takes the new package's bundle and restarts", () => {
  const r = runnerCase({ token: "t", server: "http://127.0.0.1:4310" });
  expect(r.code).toBe(0);
  expect(r.replaced).toBe(true);
  expect(r.previous).toBe("old\n");
  expect(r.out).toContain("launchctl kickstart");
});

test("a runner that points at the server's public address follows too", () => {
  const r = runnerCase(
    { token: "t", server: "https://agents.example.org/" },
    { dotEnv: 'PORT=4311\nPUBLIC_URL="https://agents.example.org"\n' },
  );
  expect(r.replaced).toBe(true);
});

test("a runner of another server, of the app or the host, or not paired, is left alone", () => {
  for (const config of [
    { token: "t", server: "http://127.0.0.1:3000" },
    { token: "t", server: "https://other.example" },
    { token: "t", server: "http://127.0.0.1:4310", managedBy: "desktop" },
    { token: "t", server: "http://127.0.0.1:4310", managedBy: "host" },
    { token: "t", server: "http://127.0.0.1:4310", mode: "system" },
    { server: "http://127.0.0.1:4310" },
  ]) {
    const r = runnerCase(config);
    expect(r.code).toBe(0);
    expect(r.replaced).toBe(false);
    expect(r.previous).toBeNull();
    expect(r.out).not.toContain("kickstart");
  }
});

test("a runner that already has the new bundle isn't restarted", () => {
  const r = runnerCase({ token: "t", server: "http://127.0.0.1:4310" }, { same: true });
  expect(r.out).toContain("up to date");
  expect(r.out).not.toContain("kickstart");
});

test("public updates never read saved credentials or send authorization", () => {
  const api = script.slice(script.indexOf("api() {"), script.indexOf('say "Service:'));
  expect(api).toContain("curl -q ");
  expect(api).toContain("--proto-redir '=https'");
  expect(script).not.toMatch(/LAZYAGENTS_OTA_TOKEN|ota-token|Authorization:|--repo/);
});
