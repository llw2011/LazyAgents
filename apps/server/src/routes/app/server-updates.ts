import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { join, resolve } from "node:path";
import { ConflictError, NotFoundError, pinnedOwner, ValidationError } from "@agenteschat/engine";
import { createRoute, z } from "@hono/zod-openapi";
import { version as packageVersion } from "../../version";
import { type AppDeps, body, createAppRouter, errors, json, requireSession, security } from "./context";

/** Semver order, prereleases included (0.0.1-beta.2 < 0.0.1-beta.10 < 0.0.1), as scripts/fork/semver.ts. */
export function compareVersions(a: string, b: string): number {
  const split = (v: string) => {
    const [core = "", pre] = v.split("-", 2) as [string, string | undefined];
    return { core: core.split(".").map(Number), pre: pre ? pre.split(".") : [] };
  };
  const x = split(a);
  const y = split(b);
  for (let i = 0; i < 3; i++) {
    const d = (x.core[i] ?? 0) - (y.core[i] ?? 0);
    if (d) return Math.sign(d);
  }
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : x.pre.length ? -1 : 1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    const pn = /^\d+$/.test(p);
    const qn = /^\d+$/.test(q);
    if (pn && qn && Number(p) !== Number(q)) return Math.sign(Number(p) - Number(q));
    if (pn !== qn) return pn ? -1 : 1;
    if (p !== q) return p < q ? -1 : 1;
  }
  return 0;
}

/**
 * Server updates by hand (this fork): the installation's owner picks a release of this fork's GitHub Releases in
 * Settings and the server installs it. Only a native server that launchd runs on a Mac (`service install`) can; the
 * update itself is scripts/fork/update-native.sh, the same one as in a terminal (signature, SHA-256, a copy of the
 * database, health check, rollback). It runs as a launchd job of its own (`UPDATER_LABEL`), since the script stops
 * this server's job and everything in it.
 */

const tags = ["System"];

export const UPDATE_REPO = "llw2011/LazyAgents";
export const UPDATER_LABEL = "com.llw.lazyagents.updater";
const SERVICE_ENV = "AGENTES_SERVER_SERVICE";
const GITHUB_API = "https://api.github.com";
const TAG = /^v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/;
const LIST_TTL_MS = 5 * 60_000;
const LOG_LINES = 40;

export type UpdateBlock = "not_service" | "no_script" | "no_token" | "unreachable";

export interface ServerRelease {
  version: string;
  publishedAt: string | null;
  prerelease: boolean;
}

export interface ServerUpdatesView {
  current: string;
  /** Why this server can't update itself from here; null when it can. */
  blocked: UpdateBlock | null;
  releases: ServerRelease[];
  updating: boolean;
  /** The end of the last update's log (`logs/update.log`), oldest line first. */
  log: string[];
}

/** What the module reads of the world, so tests give their own. */
export interface ServerUpdateHost {
  version: string;
  platform: NodeJS.Platform;
  env: NodeJS.ProcessEnv;
  /** The package this server runs from (`<root>/<version>`). */
  packageDir: string;
  fetch: typeof fetch;
  /** Runs a command, answers its exit code and output. */
  run: (cmd: string[]) => { code: number; out: string };
  uid: number;
}

export const defaultUpdateHost = (version: string): ServerUpdateHost => ({
  version,
  platform: process.platform,
  env: process.env,
  packageDir: resolve(import.meta.dir, "..", ".."),
  fetch,
  run: (cmd) => {
    const r = Bun.spawnSync(cmd, { stdout: "pipe", stderr: "pipe" });
    return { code: r.exitCode ?? 1, out: `${r.stdout.toString()}${r.stderr.toString()}` };
  },
  uid: userInfo().uid,
});

/** The data folder: `LAZYAGENTS_DATA_DIR` (native.ts sets it), else the files folder's parent. */
export function dataDir(env: NodeJS.ProcessEnv): string | null {
  if (env.LAZYAGENTS_DATA_DIR) return env.LAZYAGENTS_DATA_DIR;
  return env.FILES_DIR ? resolve(env.FILES_DIR, "..") : null;
}

/** The releases a native server can install: `v<semver>` tags with a signed native.json, newest first. */
export function releasesOf(list: unknown): ServerRelease[] {
  if (!Array.isArray(list)) return [];
  const out: ServerRelease[] = [];
  for (const r of list as {
    tag_name?: unknown;
    draft?: unknown;
    prerelease?: unknown;
    published_at?: unknown;
    assets?: { name?: unknown }[];
  }[]) {
    const m = typeof r?.tag_name === "string" ? TAG.exec(r.tag_name) : null;
    if (!m || r.draft === true) continue;
    const names = new Set((r.assets ?? []).map((a) => a?.name));
    if (!names.has("native.json") || !names.has("native.json.sig")) continue;
    out.push({
      version: m[1] as string,
      publishedAt: typeof r.published_at === "string" ? r.published_at : null,
      prerelease: r.prerelease === true,
    });
  }
  return out.sort((a, b) => compareVersions(b.version, a.version));
}

function lastLines(file: string, n: number): string[] {
  try {
    if (statSync(file).size === 0) return [];
    return readFileSync(file, "utf8").trimEnd().split("\n").slice(-n);
  } catch {
    return [];
  }
}

/** The launchd job that runs one update: the script of the package running now, for the version picked. */
export function updaterPlist(o: { script: string; version: string; data: string; log: string }): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const args = ["/bin/sh", o.script, "--version", o.version, "--data", o.data];
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${UPDATER_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
${args.map((a) => `    <string>${esc(a)}</string>`).join("\n")}
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>LANG</key><string>en_US.UTF-8</string>
    <key>LC_ALL</key><string>en_US.UTF-8</string>
    <key>PATH</key><string>/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><false/>
  <key>StandardOutPath</key><string>${esc(o.log)}</string>
  <key>StandardErrorPath</key><string>${esc(o.log)}</string>
</dict>
</plist>
`;
}

export function createServerUpdates(host: ServerUpdateHost) {
  const data = dataDir(host.env);
  const script = join(host.packageDir, "bin", "update-native.sh");
  const log = data ? join(data, "logs", "update.log") : null;
  const domain = `gui/${host.uid}`;
  let cache: { at: number; releases: ServerRelease[] } | null = null;

  const block = (): UpdateBlock | null => {
    if (host.platform !== "darwin" || host.env[SERVICE_ENV] !== "launchd" || !data) return "not_service";
    if (!existsSync(script)) return "no_script";
    return null;
  };

  const updating = () => {
    const r = host.run(["launchctl", "print", `${domain}/${UPDATER_LABEL}`]);
    return r.code === 0 && /\bstate = running\b/.test(r.out);
  };

  async function releases(fresh = false): Promise<ServerRelease[]> {
    if (!fresh && cache && Date.now() - cache.at < LIST_TTL_MS) return cache.releases;
    const res = await host.fetch(`${GITHUB_API}/repos/${UPDATE_REPO}/releases?per_page=30`, {
      headers: {
        accept: "application/vnd.github+json",
        "user-agent": "LazyAgents-server",
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const list = releasesOf(await res.json());
    cache = { at: Date.now(), releases: list };
    return list;
  }

  async function view(): Promise<ServerUpdatesView> {
    let blocked = block();
    let list: ServerRelease[] = [];
    if (!blocked || blocked === "no_script") {
      try {
        list = await releases();
      } catch {
        blocked ??= "unreachable";
      }
    }
    return {
      current: host.version,
      blocked,
      releases: list,
      updating: blocked === "not_service" ? false : updating(),
      log: log ? lastLines(log, LOG_LINES) : [],
    };
  }

  async function start(version: string) {
    if (!VERSION.test(version)) throw new ValidationError("Not a version", "server_update.version");
    const why = block();
    if (why) throw new ConflictError(`This server can't update itself (${why})`, `server_update.${why}`);
    if (updating()) throw new ConflictError("An update is already running", "server_update.running");
    if (version === host.version) throw new ConflictError("Already on this version", "server_update.current");
    const list = await releases(true);
    if (!list.some((r) => r.version === version)) throw new NotFoundError("No such release", "server_update.not_found");
    const dir = join(data as string, "updates");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    mkdirSync(join(data as string, "logs"), { recursive: true });
    const plist = join(dir, `${UPDATER_LABEL}.plist`);
    writeFileSync(plist, updaterPlist({ script, version, data: data as string, log: log as string }), { mode: 0o600 });
    writeFileSync(log as string, `Update to ${version} asked from Settings at ${new Date().toISOString()}\n`);
    // The last update's job stays loaded once it has ended: take it out before loading this one.
    host.run(["launchctl", "bootout", `${domain}/${UPDATER_LABEL}`]);
    const r = host.run(["launchctl", "bootstrap", domain, plist]);
    if (r.code !== 0) throw new ConflictError(`launchd refused the update (${r.out.trim()})`, "server_update.launchd");
  }

  return { view, start, releases };
}

const Release = z
  .object({ version: z.string(), publishedAt: z.string().nullable(), prerelease: z.boolean() })
  .openapi("ServerRelease");

const View = z
  .object({
    current: z.string(),
    blocked: z.enum(["not_service", "no_script", "no_token", "unreachable"]).nullable(),
    releases: z.array(Release),
    updating: z.boolean(),
    log: z.array(z.string()),
  })
  .openapi("ServerUpdates");

/** Server updates by hand: only the installation's pinned owner. */
export function serverUpdateRoutes(deps: AppDeps, host: ServerUpdateHost = defaultUpdateHost(packageVersion)) {
  const { db } = deps;
  const app = createAppRouter(deps);
  app.use("/server-updates", requireSession(deps.auth));
  const updates = createServerUpdates(host);

  const requireOwner = async (userId: string) => {
    if ((await pinnedOwner(db)) !== userId) throw new NotFoundError("Not found");
  };

  app.openapi(
    createRoute({
      method: "get",
      path: "/server-updates",
      tags,
      summary: "This server's version and the releases it can install",
      description: "404 for everyone but the installation's owner (its first account, kept once it is gone).",
      security,
      responses: { 200: json(View), 401: errors[401], 404: errors[404] },
    }),
    async (c) => {
      await requireOwner(c.get("user").id);
      return c.json(await updates.view(), 200);
    },
  );

  app.openapi(
    createRoute({
      method: "post",
      path: "/server-updates",
      tags,
      summary: "Install a release on this server",
      description:
        "Starts the update and answers at once; the server stops and starts again on the new version (or the previous one, when the new one doesn't answer).",
      security,
      request: { body: body(z.object({ version: z.string().max(64) })) },
      responses: { 202: json(View), 401: errors[401], 404: errors[404], 409: errors[409] },
    }),
    async (c) => {
      await requireOwner(c.get("user").id);
      await updates.start(c.req.valid("json").version);
      return c.json(await updates.view(), 202);
    },
  );

  return app;
}
