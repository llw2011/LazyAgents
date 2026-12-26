/**
 * The fork guard (FORK.md): what this fork removed must not come back with an upstream merge, and its updates must
 * stay on its own key and releases. Run by fork-release.yml before a release and by sync-upstream.sh after a merge.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { latestJson } from "./latest-json";
import { minisignVerify } from "./minisign-verify";
import { compareVersions, newestRelease } from "./semver";

const ROOT = resolve(import.meta.dir, "../..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8").replaceAll("\r\n", "\n");

/** Source the apps and the server run: code and config, not tests, docs or this guard. */
function sources(): string[] {
  const glob = new Bun.Glob("{apps,packages,deploy}/**/*.{ts,tsx,js,mjs,rs,json,yml,yaml,sh,toml}");
  const out: string[] = [];
  for (const matched of glob.scanSync({ cwd: ROOT, dot: false })) {
    const file = matched.replaceAll("\\", "/");
    if (/(^|\/)(node_modules|dist|target|gen|\.expo|ios|android)\//.test(file)) continue;
    if (/(^|\/)(test|tests|__tests__)\//.test(file) || /\.test\.[a-z]+$/.test(file)) continue;
    if (/\/locales\//.test(file) || /packages\/i18n\/src\//.test(file)) continue;
    out.push(file);
  }
  return [...out, "install.sh", "docker-compose.yml", ".env.example"];
}

const FORBIDDEN: [string, RegExp][] = [
  ["the usage report's host", /telemetry\.agentes\.chat/],
  ["TELEMETRY settings", /\bTELEMETRY(_URL)?\b/],
  ["the feedback relay's settings", /\bFEEDBACK_(RELAY|URL|INBOX)\b/],
  ["the feedback relay", /relayQueuedFeedback|sendRelayedFeedback|registerFeedbackInbox|isFeedbackRelay|feedbackRelay/],
  ["the feedback inbox", /\/api\/feedback\/inbox|feedback\/inbox/],
  ["the push relay's settings", /\bPUSH_RELAY_(URL|SERVE)\b/],
  ["the push relay", /createRelayPushSender|relayCredentials|pushRelayRoutes|\/api\/push-relay|push-relay\/v1/],
  ["agentes.chat's desktop updates", /app\.agentes\.chat\/api\/(desktop|native)\//],
  [
    "product analytics (ADR 0274)",
    /\bANALYTICS_API_(URL|KEY)\b|@agenteschat\/analytics|\bproductEvent\(|\/me\/product-analytics|createProductAnalyticsSender/,
  ],
  ["upstream Cloud runtime defaults", /app\.agentes\.chat|\b(?:CLOUD_SERVER|CLOUD_URL|isAgentesCloud)\b/],
  ["upstream's link scheme (the apps register lazyagents://, so such a link opens nothing)", /agenteschat:\/\//],
];

describe("fork guard: nothing phones home", () => {
  const files = sources();

  test("installation uses local fork images and requires an explicit setup build", () => {
    const compose = read("docker-compose.yml");
    expect(compose).not.toContain("ghcr.io/agentes-chat/");
    expect(compose).toContain("AGENTES_IMAGE:-lazyagents:local");
    expect(JSON.parse(read("packages/setup/package.json")).private).toBe(true);
    const script = read("install.sh");
    expect(script.indexOf('if [ -z "${AGENTES_INSTALL_SETUP:-}" ]')).toBeLessThan(script.indexOf("OS=$(uname -s)"));
    expect(script).not.toContain('x --bun "$SETUP"');
    const stopped = Bun.spawnSync(["sh", "install.sh", "--plan"], {
      cwd: ROOT,
      env: { ...process.env, AGENTES_INSTALL_SETUP: "" },
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(stopped.exitCode).toBe(1);
    expect(stopped.stderr.toString()).toContain("no upstream package will be installed");
  });

  test("a piped installer cannot download a replacement for its root retry", () => {
    const script = read("install.sh");
    const retry = script.slice(script.indexOf("as_root() {"), script.indexOf("\n# Whether $1"));
    const run = Bun.spawnSync(["bash", "--noprofile", "--norc", "-s"], {
      stdin: Buffer.from(`set -eu
ROOT_WHY='Docker needs root here'
ROOT_FIX='Use the local installer'
sudo() { echo unexpected-sudo; }
fetch() { echo unexpected-download; }
is_installer() { return 1; }
die() { printf '%s\\n' "$*" >&2; exit 1; }
${retry}
as_root
`),
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(run.exitCode).toBe(1);
    expect(run.stderr.toString()).toContain("a piped installer cannot be run again as root");
    expect(run.stdout.toString()).toBe("");
  });

  test("no user-facing code links the repository's blob: the guide is the server's own page", () => {
    const glob = new Bun.Glob("{apps,packages,deploy}/**/*.{ts,tsx,js,mjs,rs,json,yml,yaml,sh,toml,md}");
    const hits: string[] = [];
    for (const matched of glob.scanSync({ cwd: ROOT })) {
      const file = matched.replaceAll("\\", "/");
      if (/(^|\/)(node_modules|dist|target|gen|\.expo|ios|android)\//.test(file)) continue;
      if (/(^|\/)(test|tests|__tests__)\//.test(file) || /\.test\.[a-z]+$/.test(file)) continue;
      if (read(file).includes("github.com/llw2011/LazyAgents/blob/")) hits.push(file);
    }
    for (const file of ["install.sh", "docker-compose.yml", ".env.example"])
      if (read(file).includes("github.com/llw2011/LazyAgents/blob/")) hits.push(file);
    expect(hits).toEqual([]);
  });

  test("the guide is one file, served by the server and bundled in the app", () => {
    expect(read("apps/server/src/guide.ts")).toContain('SELF_HOSTING.md" with { type: "text" }');
    expect(read("apps/desktop/src/layer/first-run/Guide.tsx")).toContain("SELF_HOSTING.md?raw");
  });

  test("scans a real tree", () => {
    expect(files.length).toBeGreaterThan(500);
  });

  for (const [what, pattern] of FORBIDDEN) {
    test(`no ${what}`, () => {
      const hits = files.filter((file) => {
        if (!existsSync(join(ROOT, file))) return false;
        const source = read(file);
        // The exact retired origin is needed only to remove beta.1's saved default.
        const checked =
          file === "apps/desktop/src-tauri/src/legacy_servers.rs"
            ? source.replace('const RETIRED_SERVER: &str = "https://app.agentes.chat";', "")
            : source;
        return pattern.test(checked);
      });
      expect(hits).toEqual([]);
    });
  }

  test("saved server migration runs before startup grants or opens a server", () => {
    const servers = read("apps/desktop/src-tauri/src/servers.rs");
    const readSettings = servers.slice(servers.indexOf("fn read(app:"), servers.indexOf("\nfn write(app:"));
    expect(readSettings).toContain("crate::legacy_servers::migrate(&mut file.current, &mut file.servers);");
    const load = servers.slice(servers.indexOf("pub fn load(app:"), servers.indexOf("pub fn choose(app:"));
    expect(load.indexOf("read(app)")).toBeLessThan(load.indexOf("grant(app, origin)"));
    expect(load).toContain("write(app, &file)");
  });

  test("no Google Play link in the apps: LazyAgents' Android app is its own APK", () => {
    const found = Bun.spawnSync(
      [
        "git",
        "grep",
        "-l",
        "-I",
        "-E",
        "play\\.google\\.com|market://",
        "--",
        "apps",
        "packages",
        ":!**/test/**",
        ":!**/*.test.*",
      ],
      { cwd: ROOT },
    );
    expect(found.stdout.toString().trim()).toBe("");
  });

  test("the removed modules stay removed", () => {
    for (const file of [
      "packages/engine/src/telemetry.ts",
      "apps/server/src/telemetry.ts",
      "apps/server/src/routes/app/telemetry.ts",
      "packages/adapters/src/push-relay.ts",
      "packages/engine/src/push-relay.ts",
      "packages/engine/src/push-relay-client.ts",
      "apps/server/src/routes/push-relay.ts",
    ]) {
      expect(existsSync(join(ROOT, file))).toBe(false);
    }
  });

  test("the config has no relay or telemetry switches", () => {
    const schema = read("packages/config/src/schema.ts");
    for (const key of [
      "TELEMETRY",
      "TELEMETRY_URL",
      "FEEDBACK_RELAY",
      "FEEDBACK_URL",
      "FEEDBACK_INBOX",
      "PUSH_RELAY_URL",
      "PUSH_RELAY_SERVE",
    ]) {
      expect(schema).not.toMatch(new RegExp(`^\\s+${key}: \\{`, "m"));
    }
    expect(schema).not.toContain('"relay"');
  });
});

describe("fork guard: updates come from this fork", () => {
  const conf = JSON.parse(read("apps/desktop/src-tauri/tauri.conf.json")) as {
    plugins: { updater: { pubkey: string; endpoints: string[] } };
  };
  const pubkey = conf.plugins.updater.pubkey;

  test("the updater uses this fork's key and its desktop-latest release", () => {
    expect(pubkey).toBe(read("scripts/fork/fixtures/updater.pub").trim());
    expect(Buffer.from(pubkey, "base64").toString()).toContain("minisign public key: D38A8B909E750352");
    expect(conf.plugins.updater.endpoints).toEqual([
      "https://github.com/llw2011/LazyAgents/releases/download/desktop-latest/latest.json",
    ]);
  });

  test("downloads and the version check point at this fork's releases", () => {
    expect(read("apps/desktop/src-tauri/src/lib.rs")).toContain(
      'const FORK_RELEASES: &str = "https://github.com/llw2011/LazyAgents/releases/";',
    );
    expect(read("apps/desktop/src/control/version.ts")).toContain(
      'RELEASES_URL = "https://github.com/llw2011/LazyAgents/releases"',
    );
    expect(read("packages/config/src/schema.ts")).toContain('.default("llw2011/LazyAgents")');
  });

  test("update-native.sh carries the same key and the same verifier", () => {
    const script = read("scripts/fork/update-native.sh");
    expect(script).toContain(`PUBKEY="${pubkey}"`);
    const block = (text: string) =>
      (/--- minisign-verify: begin[^\n]*\n([\s\S]*?)\/\/ --- minisign-verify: end ---/.exec(text)?.[1] ?? "")
        .replace(/^export function/m, "function")
        .trim();
    const fromTs = block(read("scripts/fork/minisign-verify.ts"));
    expect(fromTs.length).toBeGreaterThan(500);
    expect(block(script)).toBe(fromTs);
  });
});

describe("minisign verification (update-native.sh, fork-release.yml)", () => {
  const pub = read("scripts/fork/fixtures/updater.pub");
  const data = readFileSync(join(ROOT, "scripts/fork/fixtures/signed.txt"));
  const sig = read("scripts/fork/fixtures/signed.txt.sig");

  test("a file signed with this fork's key checks", () => {
    expect(minisignVerify(pub, data, sig)).toBe(true);
  });

  test("a changed file, a changed signature or another key doesn't", () => {
    expect(minisignVerify(pub, Buffer.from("hello!\n"), sig)).toBe(false);
    const lines = Buffer.from(sig, "base64").toString().split("\n");
    lines[2] = "trusted comment: timestamp:0\tfile:other.txt";
    expect(minisignVerify(pub, data, Buffer.from(lines.join("\n")).toString("base64"))).toBe(false);
    const upstream =
      "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDVCREU5NDA5OTVGNEMwNUEKUldSYXdQU1ZDWlRlVzU1RVZjUno1Y1B3cS9UODJQcFd5WkJnbGNsYW5TcUc4OWpZbzRJeHU2K20K";
    expect(minisignVerify(upstream, data, sig)).toBe(false);
  });
});

describe("latest.json", () => {
  test("every Mac platform gets the universal bundle and its signature", () => {
    const json = latestJson({
      version: "v0.9.0",
      signature: "c2ln\n",
      date: "2026-11-16T08:00:00.000Z",
    });
    expect(json.version).toBe("0.9.0");
    expect(json.pub_date).toBe("2026-11-16T08:00:00Z");
    expect(json.notes).toContain("https://github.com/llw2011/LazyAgents/tree/v0.9.0");
    expect(Object.keys(json.platforms).sort()).toEqual([
      "darwin-aarch64",
      "darwin-aarch64-app",
      "darwin-x86_64",
      "darwin-x86_64-app",
    ]);
    expect(json.platforms["darwin-aarch64"]?.signature).toBe("c2ln");
    expect(json.platforms["darwin-x86_64"]?.url).toBe(
      "https://github.com/llw2011/LazyAgents/releases/download/v0.9.0/lazyagents_0.9.0_universal.app.tar.gz",
    );
  });

  test("invalid tags and absent signatures cannot produce updates", () => {
    for (const version of ["latest", "1.2.3/other", "1.2.3?x", "1.2.3-.", "1.2.3\n"]) {
      expect(() => latestJson({ version, signature: "s" })).toThrow();
    }
    expect(() => latestJson({ version: "1.2.3", signature: " " })).toThrow();
  });
});

describe("fork guard: LazyAgents keeps its own name and IDs", () => {
  const conf = JSON.parse(read("apps/desktop/src-tauri/tauri.conf.json")) as {
    productName: string;
    identifier: string;
    version: string;
    plugins: { "deep-link": { desktop: { schemes: string[] } } };
  };

  test("the desktop app: LazyAgents, com.llw.lazyagents, lazyagents://", () => {
    expect(conf.productName).toBe("LazyAgents");
    expect(conf.identifier).toBe("com.llw.lazyagents");
    expect(conf.plugins["deep-link"].desktop.schemes).toEqual(["lazyagents"]);
    expect(read("apps/desktop/src-tauri/src/deep_link.rs")).toContain('pub const SCHEME: &str = "lazyagents";');
    expect(read("apps/desktop/src-tauri/src/local_server.rs")).toContain('const FOLDER: &str = ".lazyagents";');
  });

  test("the phone app: LazyAgents, com.llw.lazyagents, lazyagents://", () => {
    const app = read("apps/mobile/app.config.ts");
    expect(app).toContain('name: variant === "production" ? "LazyAgents"');
    expect(app).toContain("bundleIdentifier: `com.llw.lazyagents${suffix}`");
    expect(app).toContain("package: `com.llw.lazyagents${suffix}`");
    expect(app).toContain('scheme: "lazyagents"');
  });

  test("the native server: lazyagents-server, ~/.lazyagents, com.llw.lazyagents.server", () => {
    expect(read("apps/server/src/native.ts")).toContain("`~/.lazyagents` by default");
    const script = read("scripts/fork/update-native.sh");
    expect(script).toContain('LABEL="com.llw.lazyagents.server"');
    expect(script).toContain('DATA="$HOME/.lazyagents"');
    expect(read("scripts/native-package.ts")).toContain("lazyagents-native-");
  });

  test("one version for the desktop app and the server, from 0.0.1 betas on (the release tag matches it)", () => {
    const version = conf.version;
    expect(JSON.parse(read("apps/desktop/package.json")).version).toBe(version);
    expect(read("apps/desktop/src-tauri/Cargo.toml")).toContain(`\nversion = "${version}"\n`);
    expect(JSON.parse(read("apps/server/package.json")).version).toBe(version);
    expect(version).toMatch(/^\d+\.\d+\.\d+(?:-(?:alpha|beta|rc)\.\d+)?$/);
    // A fresh line of versions: never upstream's 0.1.x/0.8.x and above by accident.
    expect(compareVersions(version, "0.1.0")).toBe(-1);
    expect(compareVersions(version, "0.0.1-beta.1")).not.toBe(-1);
  });

  test("the notices say LazyAgents is a modified fork, not affiliated with AGENTESCHAT (formerly Codari), and keep the attribution", () => {
    for (const file of ["FORK.md", "README.md", "NOTICE"]) {
      expect(
        read(file)
          .replace(/\n>\s?/g, " ")
          .replace(/\s+/g, " "),
      ).toContain("not affiliated with or endorsed by AGENTESCHAT, LLC");
      expect(read(file)).toContain("LazyAgents");
    }
    expect(read("NOTICE")).toContain("Based on agentes.chat by AGENTESCHAT, LLC");
    expect(read("LICENSE")).toContain("GNU AFFERO GENERAL PUBLIC LICENSE");
    expect(read("packages/client/src/lib/about.ts")).toContain("not affiliated with or endorsed by AGENTESCHAT, LLC");
  });
});

describe("fork guard: public distribution", () => {
  test("no update credentials reach the client, server or workflow", () => {
    for (const file of [
      "apps/desktop/src-tauri/src/ota.rs",
      "apps/desktop/src-tauri/src/lib.rs",
      "apps/desktop/src-tauri/build.rs",
      "apps/server/src/routes/app/server-updates.ts",
      ".github/workflows/fork-release.yml",
      ".github/workflows/fork-sign.yml",
      ".github/workflows/fork-publish.yml",
      "scripts/fork/update-native.sh",
    ]) {
      expect(read(file)).not.toMatch(/LAZYAGENTS_OTA_TOKEN|OTA_READ_TOKEN|ota-token/);
    }
    expect(read("apps/desktop/src-tauri/src/lib.rs").match(/ota::check_bundle/g)).toHaveLength(2);
    expect(read("scripts/fork/update-native.sh")).toContain('REPO="llw2011/LazyAgents"');
    expect(read("apps/server/src/routes/app/server-updates.ts")).toContain('UPDATE_REPO = "llw2011/LazyAgents"');
  });

  test("independent package and source identities keep their attribution", () => {
    expect(JSON.parse(read("package.json"))).toMatchObject({ name: "lazyagents", private: true });
    expect(JSON.parse(read("packages/setup/package.json"))).toMatchObject({
      name: "@lazyagents/setup",
      private: true,
      license: "MIT",
      bin: { "lazyagents-setup": "dist/index.js" },
    });
    expect(read("NOTICE")).toContain("Based on agentes.chat by AGENTESCHAT, LLC");
    for (const file of ["NOTICE", "packages/config/src/schema.ts", "packages/client/src/lib/about.ts"]) {
      expect(read(file)).toContain("https://github.com/llw2011/LazyAgents");
    }
  });

  test("no GitHub token is committed", () => {
    const files = [
      ...sources(),
      ...[".github/workflows/fork-release.yml", "scripts/fork/update-native.sh", "FORK.md", "README.md"],
    ];
    const token = /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/;
    const hits = files.filter((file) => existsSync(join(ROOT, file)) && token.test(read(file)));
    expect(hits).toEqual([]);
  });
});

describe("semver order (update-native.sh picks the newest release, prereleases included)", () => {
  test("betas count up, and the release is newer than its betas", () => {
    expect(compareVersions("0.0.1-beta.2", "0.0.1-beta.1")).toBe(1);
    expect(compareVersions("0.0.1-beta.10", "0.0.1-beta.9")).toBe(1);
    expect(compareVersions("0.0.1", "0.0.1-beta.10")).toBe(1);
    expect(compareVersions("0.0.1-beta.1", "0.0.1")).toBe(-1);
    expect(compareVersions("v0.0.2-beta.1", "0.0.1")).toBe(1);
    expect(compareVersions("0.0.1-rc.1", "0.0.1-beta.3")).toBe(1);
    expect(compareVersions("0.0.1-beta.1", "0.0.1-beta.1")).toBe(0);
    expect(compareVersions("desktop-latest", "0.0.1")).toBeNull();
  });

  test("the newest v<semver> release, drafts and other tags left out", () => {
    const tag = newestRelease([
      { tag_name: "desktop-latest" },
      { tag_name: "v0.0.1-beta.2" },
      { tag_name: "v0.0.1-beta.10" },
      { tag_name: "v0.0.2", draft: true },
      { tag_name: "v0.0.1-beta.9" },
      { tag_name: "cla-v1.1" },
    ]);
    expect(tag).toBe("v0.0.1-beta.10");
    expect(newestRelease([{ tag_name: "desktop-latest" }])).toBeNull();
  });

  test("update-native.sh carries the same code and never goes back without --version or --force", () => {
    const block = (text: string) =>
      (/--- semver: begin[^\n]*\n([\s\S]*?)\/\/ --- semver: end ---/.exec(text)?.[1] ?? "")
        .replace(/^export function/gm, "function")
        .trim();
    const fromTs = block(read("scripts/fork/semver.ts"));
    expect(fromTs.length).toBeGreaterThan(500);
    const script = read("scripts/fork/update-native.sh");
    expect(block(script)).toBe(fromTs);
    expect(script).toContain("releases?per_page=100");
    expect(script).not.toContain('releases/latest"');
    expect(script).toContain('semver.ts" compare "$NEW" "$CURRENT"');
  });

  test("the publisher marks betas as prereleases and the builder keeps CFBundleVersion numeric", () => {
    const workflow = read(".github/workflows/fork-publish.yml");
    expect(workflow).toContain('case "$VERSION" in *-*) PRE=(--prerelease) ;; esac');
    expect(read(".github/workflows/fork-release.yml")).toContain(".bundle.macOS.bundleVersion = $b");
    expect(workflow).toContain("TAG=v$VERSION");
  });
});

/**
 * The words of every app in every language (2026-11-24: an upstream merge took upstream's locale files whole, so the
 * name came back as agentes.chat in twelve languages and Settings › Server updates lost its words). The name stays
 * LazyAgents everywhere a person reads it; only the attribution line NOTICE requires (`settings.about.basedOn`), URLs
 * and comments may say agentes.chat.
 */
describe("fork guard: the words say LazyAgents in every language", () => {
  const NAME = /(?<![A-Za-z0-9_./@:-])agentes\.chat(?![A-Za-z0-9_/]|\.[a-z])/;
  const wordFiles = () => {
    const patterns = [
      "packages/i18n/src/en.ts",
      "packages/i18n/src/pt-BR.ts",
      "packages/i18n/src/locales/*.json",
      "apps/desktop/src/i18n/keys.*.ts",
      "apps/desktop/src/i18n/locales/*.json",
      "apps/mobile/src/features/i18n/keys.*.ts",
      "apps/mobile/src/features/i18n/locales/*.json",
    ];
    return patterns
      .flatMap((p) => [...new Bun.Glob(p).scanSync({ cwd: ROOT })])
      .map((f) => f.replaceAll("\\", "/"))
      .sort();
  };
  const flat = (o: unknown, prefix = "", out: Record<string, string> = {}) => {
    if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) flat(v, prefix ? `${prefix}.${k}` : k, out);
    else if (typeof o === "string") out[prefix.replace(/\.value$/, "")] = o;
    return out;
  };

  test("there are word files to check", () => {
    expect(wordFiles().length).toBeGreaterThan(50);
  });

  test("no word a person reads names agentes.chat (the attribution line excepted)", () => {
    const found: string[] = [];
    for (const file of wordFiles()) {
      const text = read(file);
      if (file.endsWith(".json")) {
        for (const [key, value] of Object.entries(flat(JSON.parse(text))))
          if (!key.endsWith("about.basedOn") && NAME.test(value)) found.push(`${file}: ${key}`);
      } else {
        text.split("\n").forEach((line, i) => {
          if (/^\s*(\*|\/\/|\/\*\*)/.test(line) || /\bbasedOn\b/.test(line)) return;
          if (NAME.test(line)) found.push(`${file}:${i + 1}`);
        });
      }
    }
    expect(found).toEqual([]);
  });

  test("Settings › Server updates has its words in every language", () => {
    expect(read("packages/i18n/src/en.ts")).toContain("serverUpdates: {");
    expect(read("packages/i18n/src/pt-BR.ts")).toContain("serverUpdates: {");
    const missing: string[] = [];
    for (const file of wordFiles().filter((f) => f.startsWith("packages/i18n/src/locales/"))) {
      const keys = Object.keys(flat(JSON.parse(read(file)))).filter((k) => k.startsWith("settings.serverUpdates."));
      if (keys.length < 15) missing.push(`${file}: ${keys.length} keys`);
    }
    expect(missing).toEqual([]);
  });

  test("the attribution line still says agentes.chat by AGENTESCHAT, LLC (NOTICE, AGPL 7(b))", () => {
    for (const file of ["packages/i18n/src/en.ts", "packages/i18n/src/pt-BR.ts"]) {
      const line = read(file)
        .split("\n")
        .find((l) => /\bbasedOn:/.test(l));
      expect({ file, line }).toEqual({
        file,
        line: expect.stringMatching(/<site>agentes\.chat<\/site>.*AGENTESCHAT, LLC/),
      });
    }
  });

  test("the words of what this fork removed stay out (usage report, problem reports)", () => {
    const back: string[] = [];
    for (const file of wordFiles().filter((f) => f.endsWith(".json")))
      for (const key of Object.keys(flat(JSON.parse(read(file)))))
        if (/^(settings\.telemetry|problemReport)\./.test(key)) back.push(`${file}: ${key}`);
    expect(back).toEqual([]);
  });
});

describe("help and changelog links stay on the server", () => {
  /** Every help and changelog address is the server's own (`/help`, `/whats-new`): none is built on upstream's site. */
  test("no source builds an agentes.chat docs, changelog or atualizacoes address", () => {
    const glob = new Bun.Glob("{apps,packages}/**/*.{ts,tsx,rs}");
    const found: string[] = [];
    for (const matched of glob.scanSync({ cwd: ROOT, dot: false })) {
      const file = matched.replaceAll("\\", "/");
      if (/(^|\/)(node_modules|dist|target|gen|\.expo|ios|android)\//.test(file)) continue;
      if (/(^|\/)(test|tests|__tests__|stories)\//.test(file) || /\.test\.[a-z]+$/.test(file)) continue;
      // The words people read (legal pages, translations) may name the site; an address built in code may not.
      if (/\/locales\/|packages\/i18n\/src\/legal\//.test(file)) continue;
      read(file)
        .split("\n")
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
          if (
            /agentes\.chat\/(?:[a-z]{2}\/)?(?:docs|changelog|atualizacoes)\b|DOCS_SITE\}\/(?:[a-z]{2}\/)?(?:docs|changelog)/.test(
              line,
            )
          )
            found.push(`${file}:${i + 1}`);
        });
    }
    expect(found).toEqual([]);
  });
});
