import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import type { Database } from "./client";

export interface AppliedMigration {
  hash: string;
  createdAt: number;
}

export interface KnownMigration {
  tag: string;
  hash: string;
  when: number;
}

/** Why the database's migrations don't match this build. */
export class MigrationMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MigrationMismatchError";
  }
}

/**
 * Compares the migrations recorded in the database with this build's files,
 * by position: a changed file (other hash or journal date) at an applied
 * index, or more applied migrations than files (an older build against a
 * newer database) is a mismatch. Committed migrations are frozen; a fix
 * always goes in a new migration.
 */
export function checkMigrations(applied: AppliedMigration[], known: KnownMigration[]): string | null {
  // Drizzle runs only migrations dated after the newest applied one: one dated earlier is skipped without a word.
  for (let i = 1; i < known.length; i++) {
    const [before, k] = [known[i - 1] as KnownMigration, known[i] as KnownMigration];
    if (k.when <= before.when) {
      return `Migration ${k.tag} is dated before ${before.tag} in the journal, so a database that has ${before.tag} would skip it. Regenerate it after the latest migration.`;
    }
  }
  if (applied.length > known.length) {
    return `The database has ${applied.length} migrations but this build knows ${known.length}: it was migrated by a newer version. Deploy that version (or newer) instead.`;
  }
  for (let i = 0; i < applied.length; i++) {
    const a = applied[i] as AppliedMigration;
    const k = known[i] as KnownMigration;
    const diffs = [
      a.hash !== k.hash && `hash: expected ${k.hash}, found ${a.hash}`,
      a.createdAt !== k.when && `date: expected ${k.when}, found ${a.createdAt}`,
    ].filter(Boolean);
    if (diffs.length) {
      return `Migration ${k.tag} does not match the database's applied migration at index ${i} (${diffs.join("; ")}). Either the file was changed after it was applied (committed migrations are frozen: restore the file and put the change in a new migration) or this database ran another build: one that was never released, or another app built on agentes.chat that uses the same data folder. Nothing was migrated. To get help, use Send a report in the desktop app, or open an issue at https://github.com/llw2011/LazyAgents/issues with this line.`;
    }
  }
  return null;
}

/** This build's migrations, with drizzle's own hashing (sha256 of the SQL file). */
export function knownMigrations(migrationsFolder: string): KnownMigration[] {
  const journal = JSON.parse(readFileSync(`${migrationsFolder}/meta/_journal.json`, "utf8")) as {
    entries: { tag: string; when: number }[];
  };
  const files = readMigrationFiles({ migrationsFolder });
  return journal.entries.map((e, i) => ({ tag: e.tag, when: e.when, hash: files[i]?.hash ?? "" }));
}

/** Migrations recorded in `drizzle.__drizzle_migrations` (none on a fresh database). */
export async function appliedMigrations(db: Database): Promise<AppliedMigration[]> {
  const exists = (await db.execute(sql`select to_regclass('drizzle.__drizzle_migrations') as t`)) as unknown;
  const rows = (Array.isArray(exists) ? exists : (exists as { rows: { t: unknown }[] }).rows) as { t: unknown }[];
  if (!rows[0]?.t) return [];
  const result = (await db.execute(
    sql`select hash, created_at from drizzle.__drizzle_migrations order by created_at, id`,
  )) as unknown;
  const list = (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as {
    hash: string;
    created_at: string | number;
  }[];
  return list.map((r) => ({ hash: r.hash, createdAt: Number(r.created_at) }));
}

/**
 * LazyAgents: migrations a fork build applied under a number upstream later gave to another migration, each with the
 * migration of this build that does its work again without failing on a database that has it. 0.0.1-beta.20 added
 * `machine_accounts.codex_models` as `0470_codex_account_models`; upstream's `0470` is `recording_started_by_agent`,
 * and the column came as `0517_codex_account_models`, then as `0526_codex_account_models` after upstream's own 0517 (`ADD COLUMN IF NOT
 * EXISTS`). Left recorded, it stood at index
 * 454 in place of upstream's 0470, so every later build refused that database (0.0.1-beta.22 didn't start on it).
 */
export const RETIRED_FORK_MIGRATIONS = [
  {
    tag: "0470_codex_account_models",
    hash: "ee9a9827eabb079a009d7a172aa8a78d868ec5b3ad533a8a25ce5bfaf64d6e99",
    createdAt: 1797480000000,
    redoneBy: "0583_codex_account_models",
  },
  // 0.0.1-beta.22: the same column as `0517`, a number upstream then gave to `run_foreign_key_indexes`.
  {
    tag: "0517_codex_account_models",
    hash: "238a9d000ed83d2095b93faffdcdd8dc033375106b3f546d61803af2c1bf743f",
    createdAt: 1798014406786,
    redoneBy: "0583_codex_account_models",
  },
  // 0.0.1-beta.23: the same column as `0517`, numbered `0526`, a number upstream then gave to `agent_mail` (desktop-v0.9.27).
  {
    tag: "0526_codex_account_models",
    hash: "238a9d000ed83d2095b93faffdcdd8dc033375106b3f546d61803af2c1bf743f",
    createdAt: 1798047395144,
    redoneBy: "0583_codex_account_models",
  },
  // 0.0.1-beta.24: the same column numbered `0540`, and the fork's default `0541`, numbers upstream then gave to
  // `machine_holds_restart` and `public_link_ended`.
  {
    tag: "0540_codex_account_models",
    hash: "238a9d000ed83d2095b93faffdcdd8dc033375106b3f546d61803af2c1bf743f",
    createdAt: 1798189396950,
    redoneBy: "0583_codex_account_models",
  },
  {
    tag: "0541_new_workspaces_ask_risky",
    hash: "42a3052cfc41c2dccc9ed5e71eb4c1fbb1bbfb09d6e9380f26c0d04fc2af6f64",
    createdAt: 1798189456950,
    redoneBy: "0584_new_workspaces_ask_risky",
  },
  // 0.0.1-beta.25 and .26: `0544` and `0545`, numbers upstream then gave to `call_seat_dropped` and `connection_preset`.
  {
    tag: "0544_codex_account_models",
    hash: "238a9d000ed83d2095b93faffdcdd8dc033375106b3f546d61803af2c1bf743f",
    createdAt: 1798237135837,
    redoneBy: "0583_codex_account_models",
  },
  {
    tag: "0545_new_workspaces_ask_risky",
    hash: "42a3052cfc41c2dccc9ed5e71eb4c1fbb1bbfb09d6e9380f26c0d04fc2af6f64",
    createdAt: 1798237195837,
    redoneBy: "0584_new_workspaces_ask_risky",
  },
  // 0.0.1-beta.27: `0548` and `0549`, numbers upstream then gave to `widget_words_by` (and the next one).
  {
    tag: "0548_codex_account_models",
    hash: "238a9d000ed83d2095b93faffdcdd8dc033375106b3f546d61803af2c1bf743f",
    createdAt: 1798273440232,
    redoneBy: "0583_codex_account_models",
  },
  {
    tag: "0549_new_workspaces_ask_risky",
    hash: "42a3052cfc41c2dccc9ed5e71eb4c1fbb1bbfb09d6e9380f26c0d04fc2af6f64",
    createdAt: 1798273500232,
    redoneBy: "0584_new_workspaces_ask_risky",
  },
  // Renumbered again after upstream's `0582_right_hand_own_rights` (2027-01-01 sync): the same two migrations, `0549` and `0550`.
  {
    tag: "0549_codex_account_models",
    hash: "238a9d000ed83d2095b93faffdcdd8dc033375106b3f546d61803af2c1bf743f",
    createdAt: 1798295643168,
    redoneBy: "0583_codex_account_models",
  },
  {
    tag: "0550_new_workspaces_ask_risky",
    hash: "42a3052cfc41c2dccc9ed5e71eb4c1fbb1bbfb09d6e9380f26c0d04fc2af6f64",
    createdAt: 1798295703168,
    redoneBy: "0584_new_workspaces_ask_risky",
  },
] as const;

/**
 * The retired fork migrations `applied` holds and this build may let go: the same file (hash and date) and the
 * migration redoing it among `known`. A build without that one keeps the record, so the guard still refuses it.
 */
export function retiredForkMigrations(applied: AppliedMigration[], known: KnownMigration[]) {
  const tags = new Set(known.map((k) => k.tag));
  return RETIRED_FORK_MIGRATIONS.filter(
    (r) => tags.has(r.redoneBy) && applied.some((a) => a.hash === r.hash && a.createdAt === r.createdAt),
  );
}

/** Boot guard: throws (before anything is migrated) when the database and this build disagree. */
export async function assertMigrationsMatch(db: Database, migrationsFolder: string) {
  const known = knownMigrations(migrationsFolder);
  // The record of a retired fork migration goes first: its work is redone, after it, by the migration named for it.
  for (const r of retiredForkMigrations(await appliedMigrations(db), known)) {
    await db.execute(
      sql`delete from drizzle.__drizzle_migrations where hash = ${r.hash} and created_at = ${r.createdAt}`,
    );
  }
  const problem = checkMigrations(await appliedMigrations(db), known);
  if (problem) throw new MigrationMismatchError(problem);
}
