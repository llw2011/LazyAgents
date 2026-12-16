import { afterAll, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dirs: string[] = [];
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});
const script = join(import.meta.dir, "check-migration-drift.sh").replaceAll("\\", "/");

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "lazyagents-drift-test-"));
  dirs.push(dir);
  const migrations = join(dir, "packages/db/migrations");
  mkdirSync(migrations, { recursive: true });
  writeFileSync(join(migrations, "original.sql"), "select 1;\n");
  for (const args of [
    ["init", "--quiet"],
    ["add", "."],
    ["-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "--quiet", "-m", "initial"],
  ]) {
    const result = Bun.spawnSync(["git", ...args], { cwd: dir });
    if (result.exitCode !== 0) throw new Error(result.stderr.toString());
  }
  return {
    dir,
    migrations,
    run(mode = "clean") {
      return Bun.spawnSync(
        [
          "bash",
          "--noprofile",
          "--norc",
          "-c",
          `
bun() {
  touch generated
  case "$GENERATOR" in
    fail) return 23 ;;
    drift) printf 'select 2;\n' > packages/db/migrations/generated.sql ;;
  esac
}
source "$1"
`,
          "test",
          script,
        ],
        { cwd: dir, env: { ...process.env, GENERATOR: mode } },
      );
    },
  };
}

test("pre-existing tracked and untracked migration work is preserved without generating", () => {
  const f = fixture();
  writeFileSync(join(f.migrations, "original.sql"), "my edit\n");
  writeFileSync(join(f.migrations, "unfinished.sql"), "my new migration\n");
  expect(f.run().exitCode).toBe(1);
  expect(readFileSync(join(f.migrations, "original.sql"), "utf8")).toBe("my edit\n");
  expect(readFileSync(join(f.migrations, "unfinished.sql"), "utf8")).toBe("my new migration\n");
  expect(existsSync(join(f.dir, "generated"))).toBe(false);
});

test("a generator failure cannot be reported as a clean schema", () => {
  expect(fixture().run("fail").exitCode).toBe(23);
});

test("new drift fails the check and remains available to review", () => {
  const f = fixture();
  expect(f.run("drift").exitCode).toBe(1);
  expect(readFileSync(join(f.migrations, "generated.sql"), "utf8")).toBe("select 2;\n");
});

test("a clean generated schema passes", () => {
  expect(fixture().run().exitCode).toBe(0);
});
