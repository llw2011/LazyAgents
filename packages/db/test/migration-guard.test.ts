import { expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { migrationsFolder } from "../src/client";
import {
  appliedMigrations,
  assertMigrationsMatch,
  checkMigrations,
  knownMigrations,
  MigrationMismatchError,
  RETIRED_FORK_MIGRATIONS,
  retiredForkMigrations,
} from "../src/migration-guard";
import { createTestDatabase } from "./pglite";

const known = [
  { tag: "0000_init", hash: "a", when: 1 },
  { tag: "0001_more", hash: "b", when: 2 },
];

test("matching, pending, changed and newer-database cases", () => {
  expect(checkMigrations([{ hash: "a", createdAt: 1 }], known)).toBeNull(); // one pending: fine
  expect(checkMigrations([], known)).toBeNull();
  const hash = checkMigrations([{ hash: "x", createdAt: 1 }], known);
  expect(hash).toContain("Migration 0000_init does not match");
  expect(hash).toContain("index 0 (hash: expected a, found x)");
  expect(hash).toContain("Send a report in the desktop app, or open an issue");
  const date = checkMigrations(
    [
      { hash: "a", createdAt: 1 },
      { hash: "b", createdAt: 9 },
    ],
    known,
  );
  expect(date).toContain("0001_more");
  expect(date).toContain("index 1 (date: expected 2, found 9)");
  expect(
    checkMigrations(
      [
        { hash: "a", createdAt: 1 },
        { hash: "b", createdAt: 2 },
        { hash: "c", createdAt: 3 },
      ],
      known,
    ),
  ).toContain("migrated by a newer version");
  // A migration merged after a newer one with its own older date: drizzle would skip it.
  const late = [...known, { tag: "0002_late", hash: "c", when: 2 }];
  expect(checkMigrations([{ hash: "a", createdAt: 1 }], late)).toContain("0002_late is dated before 0001_more");
});

test("a migrated test database matches this build; tampering is refused before migrating", async () => {
  const { db, close } = await createTestDatabase();
  try {
    const files = knownMigrations(migrationsFolder);
    expect((await appliedMigrations(db)).length).toBe(files.length);
    await assertMigrationsMatch(db, migrationsFolder);

    // A migration file changed after it was applied (here: the record of it).
    await db.execute(
      sql`update drizzle.__drizzle_migrations set hash = 'changed' where created_at = ${files[3]?.when ?? 0}`,
    );
    const changed = await assertMigrationsMatch(db, migrationsFolder).catch((e) => e);
    expect(changed).toBeInstanceOf(MigrationMismatchError);
    expect(String(changed.message)).toContain(files[3]?.tag ?? "");
    await db.execute(
      sql`update drizzle.__drizzle_migrations set hash = ${files[3]?.hash ?? ""} where hash = 'changed'`,
    );

    // The database was migrated by a newer build.
    await db.execute(
      sql`insert into drizzle.__drizzle_migrations (hash, created_at) values ('future', 99999999999999)`,
    );
    await expect(assertMigrationsMatch(db, migrationsFolder)).rejects.toThrow("newer version");
  } finally {
    await close();
  }
});

test("journal dates only grow (the migrator skips a migration dated before the last applied one)", () => {
  const files = knownMigrations(migrationsFolder);
  for (let i = 1; i < files.length; i++) {
    const prev = files[i - 1];
    const cur = files[i];
    if (!prev || !cur) continue;
    expect({ tag: cur.tag, after: cur.when > prev.when }).toEqual({ tag: cur.tag, after: true });
  }
});

test("a database beta.20 migrated (its own 0470) is let go of that record and migrates on; a build without the redo keeps refusing", async () => {
  const retired = RETIRED_FORK_MIGRATIONS[0];
  const files = knownMigrations(migrationsFolder);
  const at = files.findIndex((f) => f.tag === "0470_recording_started_by_agent");
  expect(at).toBeGreaterThan(0);
  expect(files.some((f) => f.tag === retired.redoneBy)).toBe(true);
  // Without the redo in the build: nothing is let go.
  const applied = [{ hash: retired.hash, createdAt: retired.createdAt }];
  expect(retiredForkMigrations(applied, files)).toHaveLength(1);
  expect(
    retiredForkMigrations(
      applied,
      files.filter((f) => f.tag !== retired.redoneBy),
    ),
  ).toHaveLength(0);
  // The same file only: another hash or date at that place is a mismatch as before.
  expect(retiredForkMigrations([{ hash: retired.hash, createdAt: 1 }], files)).toHaveLength(0);

  const { db, close } = await createTestDatabase();
  try {
    // What beta.20 left: upstream's migrations up to 0469, then its own 0470 (the column already there).
    const keep = files.slice(0, at).map((f) => f.when);
    await db.execute(sql`delete from drizzle.__drizzle_migrations where created_at > ${keep.at(-1) ?? 0}`);
    await db.execute(
      sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${retired.hash}, ${retired.createdAt})`,
    );
    expect(checkMigrations(await appliedMigrations(db), files)).toContain("0470_recording_started_by_agent");
    await assertMigrationsMatch(db, migrationsFolder);
    const left = await appliedMigrations(db);
    expect(left).toHaveLength(at);
    expect(left.some((a) => a.hash === retired.hash)).toBe(false);
  } finally {
    await close();
  }
});

test("a database beta.22 migrated (its own 0517) is let go of that record and migrates on", async () => {
  const retired = RETIRED_FORK_MIGRATIONS[1];
  const files = knownMigrations(migrationsFolder);
  const at = files.findIndex((f) => f.tag === "0517_run_foreign_key_indexes");
  expect(at).toBeGreaterThan(0);
  expect(files.some((f) => f.tag === retired.redoneBy)).toBe(true);
  const { db, close } = await createTestDatabase();
  try {
    await db.execute(sql`delete from drizzle.__drizzle_migrations where created_at > ${files[at - 1]?.when ?? 0}`);
    await db.execute(
      sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${retired.hash}, ${retired.createdAt})`,
    );
    expect(checkMigrations(await appliedMigrations(db), files)).toContain("0517_run_foreign_key_indexes");
    await assertMigrationsMatch(db, migrationsFolder);
    const left = await appliedMigrations(db);
    expect(left).toHaveLength(at);
    expect(left.some((a) => a.hash === retired.hash)).toBe(false);
  } finally {
    await close();
  }
});
