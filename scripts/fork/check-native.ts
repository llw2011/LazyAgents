/** Exercise the actual Linux archive before signing. `version` alone never imports the server. */
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packageName } from "../native-package";

const [, , out, version] = process.argv;
if (!out || !version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version))
  throw new Error("usage: bun scripts/fork/check-native.ts <packages directory> <version>");

const work = mkdtempSync(join(tmpdir(), "lazyagents-native-check-"));
try {
  const archive = join(out, packageName(version, "linux-x64"));
  const unpack = Bun.spawnSync(["tar", "-xzf", archive, "-C", work], { stderr: "inherit" });
  if (!unpack.success) throw new Error(`Could not extract ${archive}`);
  const launcher = join(work, "lazyagents", version, "bin/lazyagents-server");
  const data = join(work, "data");
  const ready = join(data, "server.json");
  const child = Bun.spawn([launcher, "--data", data, "--until-stdin-ends"], {
    cwd: work,
    env: { HOME: work, PATH: "/usr/bin:/bin", TMPDIR: work },
    stdin: "pipe",
    stdout: "ignore",
    stderr: "inherit",
  });
  try {
    const deadline = Date.now() + 90_000;
    while (!existsSync(ready)) {
      if (child.exitCode !== null || child.signalCode !== null)
        throw new Error(`Packaged server exited before startup (${await child.exited})`);
      if (Date.now() >= deadline) throw new Error("Packaged server did not start within 90 seconds");
      await Bun.sleep(200);
    }
    const info = await Bun.file(ready).json();
    if (info.pid !== child.pid || info.version !== version || !/^http:\/\/127\.0\.0\.1:\d+$/.test(info.url))
      throw new Error("Unexpected packaged server identity or address");
    const res = await fetch(`${info.url}/api/health`, { redirect: "error", signal: AbortSignal.timeout(5000) });
    const health = (await res.json()) as { status?: string; database?: string; version?: string };
    if (!res.ok || health.status !== "ok" || health.database !== "ok" || health.version !== version)
      throw new Error(`Packaged server failed /api/health for ${version}`);
    console.log(`Packaged server ${version}: /api/health and database OK`);
  } finally {
    // Close the launcher's stdin as the desktop app does. Never signal a PID read from disk.
    const stop = setTimeout(() => child.kill("SIGKILL"), 5000);
    child.stdin.end();
    await child.exited;
    clearTimeout(stop);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
