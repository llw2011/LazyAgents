import { expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CLI = join(import.meta.dir, "../src/cli.ts");

/** The setup as inside the app image (no Docker to drive), in an empty folder, its answers piped in. */
async function setup(args: string[], answers: string[], files: Record<string, string> = {}) {
  const home = mkdtempSync(join(tmpdir(), "agentes-setup-"));
  const dir = join(home, "workspace");
  try {
    mkdirSync(dir);
    for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
    const script = `const { main } = await import(${JSON.stringify(CLI)});
process.exitCode = await main(${JSON.stringify(args)}, { image: true });`;
    const child = Bun.spawn([process.execPath, "-e", script], {
      cwd: dir,
      env: { PATH: process.env.PATH ?? "", HOME: home, NO_COLOR: "1" },
      stdin: new Blob([answers.map((a) => `${a}\n`).join("")]),
      stdout: "pipe",
      stderr: "pipe",
    });
    const [out, err, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    return {
      out: out + err,
      stdout: out,
      code,
      written: readdirSync(dir),
      env: existsSync(join(dir, ".env")) ? readFileSync(join(dir, ".env"), "utf8") : null,
      compose: existsSync(join(dir, "docker-compose.yml"))
        ? readFileSync(join(dir, "docker-compose.yml"), "utf8")
        : null,
    };
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

test("a secret answer piped to the setup leaves only marks in its output", async () => {
  // The second answer is no choice at all: the setup stops there, before it writes anything.
  const { out, code, written } = await setup(["--network", "tailscale"], ["tskey-auth-EXAMPLE00000000", "9"]);
  expect(out).toContain("Paste the auth key");
  expect(out).toMatch(/(?:▪{8}|\*{8})/);
  expect(out).not.toContain("tskey-auth-E");
  expect(out).not.toContain("EXAMPLE");
  expect(code).toBe(1);
  expect(written).not.toContain(".env");
}, 60_000);

test("a missing or incompatible compose file stops setup before writing settings", async () => {
  const original = "# Keep this operator configuration\nPUBLIC_URL=http://localhost:3000\n";
  for (const compose of [null, "services:\n  agentes:\n    image: lazyagents:local\n"]) {
    for (const existing of [false, true]) {
      const files: Record<string, string> = {};
      if (existing) files[".env"] = original;
      if (compose) files["docker-compose.yml"] = compose;
      const run = await setup(
        [
          "--network",
          "domain",
          "--domain",
          "chat.example.com",
          "--email",
          "skip",
          "--computer",
          "no",
          "--no-start",
          "--json",
        ],
        [],
        files,
      );
      expect(run.code).toBe(1);
      expect(JSON.parse(run.stdout)).toMatchObject({ ok: false, check: "compose" });
      expect(run.env).toBe(existing ? original : null);
      expect(run.compose).toBe(compose);
      expect(run.written.sort()).toEqual(Object.keys(files).sort());
    }
  }
}, 60_000);

test("local setup refuses an unrelated compose file before creating .env", async () => {
  const compose = "services:\n  other-app:\n    image: example:test\n";
  const run = await setup(["--network", "local", "--email", "skip", "--computer", "no", "--no-start", "--json"], [], {
    "docker-compose.yml": compose,
  });
  expect(run.code).toBe(1);
  expect(JSON.parse(run.stdout)).toMatchObject({
    ok: false,
    check: "compose",
    error: "docker-compose.yml has no agentes service.",
  });
  expect(run.env).toBeNull();
  expect(run.compose).toBe(compose);
});
