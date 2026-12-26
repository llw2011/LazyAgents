#!/usr/bin/env bun
/**
 * Writes the phone's What's new (`apps/mobile/src/features/me/fork-changes.json`) from this fork's own history: the
 * first-parent commits since the fork began, grouped by release (`release: …` / `chore(release): …`), newest first.
 * A merge of a fork branch lists that branch's commits; a sync with upstream is one line (its commits are upstream's).
 *
 * Its "Fork from upstream" part comes from `scripts/fork/upstream.json` (kept by hand at every sync: how the fork
 * differs, what it leaves out and why), plus every upstream commit not merged yet, each with its plan and reason: its
 * entry under `reviewed`, a `rules` pattern's, or "not reviewed yet" (the tests refuse that), and the first upstream
 * release that has it.
 *
 * Run before a release, and after every upstream sync, with upstream fetched (`git fetch upstream main`):
 * `bun scripts/fork/whats-new.ts [--upstream <ref>]`.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** The fork's first commit's parent: what came before is upstream's. */
export const FORK_BASE = "faba73bc3a";

export interface Commit {
  sha: string;
  date: string;
  subject: string;
  /** For a merge, the merged branch's own commits (oldest first). */
  merged?: Commit[];
}

export interface Change {
  date: string;
  kind: string;
  scope?: string;
  text: string;
}

export interface Release {
  version: string | null;
  date: string;
  note?: string;
  changes: Change[];
}

/** Words in Chinese and English: the phone shows Chinese to a Chinese phone, English to every other. */
export interface Words {
  zh: string;
  en: string;
}

/** `scripts/fork/upstream.json`. */
export interface UpstreamFile {
  upstream: string;
  /** The upstream commit the newest sync merged. */
  synced: { sha: string; label: string; date: string };
  labels: Record<Label, Words>;
  differences: { title: Words; text: Words }[];
  /** Upstream features the fork removes at every sync, and why. */
  dropped: { what: Words; why: Words; paths: string[] }[];
  /** What the next sync does with a commit: merge it, merge it changed, merge it with a new APK, leave it out. */
  plans: Record<Plan, Words>;
  /** Each reason a commit is not merged yet: its plan and why, in Chinese and English. */
  reasons: Record<string, { plan: Plan; why: Words }>;
  /** Every upstream commit reviewed since the last sync, and its reason (a key of `reasons`). */
  reviewed: { sha: string; reason: string; note?: Words }[];
  /** A reason for every upstream commit whose subject matches, reviewed or not. */
  rules: { match: string; reason: string }[];
  /** An upstream commit nobody reviewed yet. */
  pending: { plan: Plan; why: Words };
}

export type Plan = "merge" | "change" | "apk" | "never" | "review";
export type Label =
  | "section"
  | "differences"
  | "dropped"
  | "notMerged"
  | "synced"
  | "checked"
  | "notMergedNote"
  | "released"
  | "unreleased";

export interface NotMerged {
  sha: string;
  date: string;
  subject: string;
  /** The key of its reason, or "pending". */
  reason: string;
  plan: Plan;
  why: Words;
  note?: Words;
  /** The first upstream release that has it, or null. */
  release: string | null;
}

const RELEASE = /^(?:release|chore\(release\)): /;
const VERSION = /\b(\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?)\b/;
export const UPSTREAM_SYNC = /^merge: .*\b(?:upstream|agentes\.chat)\b/i;
const CONVENTIONAL = /^([a-z]+)(?:\(([^)]+)\))?!?: (.+)$/;
/** Never shown: dependency bumps and the release's own bookkeeping. */
const SKIP = /^chore\(deps\)|\[skip ci\]/;
/** Links the fork guard keeps out of the apps (upstream's scheme, the store). */
const GUARDED = /agenteschat:\/\/|play\.google\.com|market:\/\//g;
/** Kept off a file the public source carries: private addresses, IPs and anything key-like. */
const PRIVATE = /\b\d{1,3}(?:\.\d{1,3}){3}\b|083848|\.local\b|ssh-|BEGIN [A-Z ]*KEY|gh[pousr]_[A-Za-z0-9]{20,}/;

export function changeOf(c: Commit): Change | null {
  if (SKIP.test(c.subject) || PRIVATE.test(c.subject) || new RegExp(GUARDED.source).test(c.subject)) return null;
  if (UPSTREAM_SYNC.test(c.subject)) return { date: c.date, kind: "upstream", text: c.subject.replace(/^merge: /, "") };
  const m = CONVENTIONAL.exec(c.subject);
  if (!m) return { date: c.date, kind: "change", text: c.subject };
  const [, kind = "change", scope, text = c.subject] = m;
  return scope ? { date: c.date, kind, scope, text } : { date: c.date, kind, text };
}

/** First-parent commits, oldest first, into releases, newest first. */
export function groupReleases(commits: Commit[]): Release[] {
  const out: Release[] = [];
  let changes: Change[] = [];
  for (const c of commits) {
    if (RELEASE.test(c.subject)) {
      const version = VERSION.exec(c.subject)?.[1] ?? c.subject.replace(RELEASE, "");
      const note = c.subject.replace(RELEASE, "");
      out.push({ version, date: c.date, ...(note !== version ? { note } : {}), changes: changes.reverse() });
      changes = [];
      continue;
    }
    const own = c.merged && !UPSTREAM_SYNC.test(c.subject) ? c.merged : [c];
    for (const one of own) {
      const change = changeOf(one);
      if (change) changes.push(change);
    }
  }
  if (changes.length > 0)
    out.push({ version: null, date: changes[changes.length - 1]?.date ?? "", changes: changes.reverse() });
  return out.reverse();
}

/**
 * Each upstream commit not merged (newest first), with its plan and reason: its review's, a rule's, or not reviewed
 * yet; and the first upstream release that has it (`releases`: sha → tag).
 */
export function notMergedOf(commits: Commit[], file: UpstreamFile, releases: Map<string, string> = new Map()) {
  const rules = file.rules.map((r) => ({ match: new RegExp(r.match), reason: r.reason }));
  return commits.map((c): NotMerged => {
    const seen = file.reviewed.find((r) => c.sha.startsWith(r.sha) || r.sha.startsWith(c.sha));
    const key = seen?.reason ?? rules.find((r) => r.match.test(c.subject))?.reason ?? "pending";
    const reason = file.reasons[key] ?? file.pending;
    return {
      sha: c.sha.slice(0, 10),
      date: c.date,
      subject: c.subject.replace(GUARDED, "[link]"),
      reason: file.reasons[key] ? key : "pending",
      plan: reason.plan,
      why: reason.why,
      ...(seen?.note ? { note: seen.note } : {}),
      release: releases.get(c.sha) ?? null,
    };
  });
}

/** Each commit past `base` and the first upstream release tag (`v*`, `desktop-v*`) that has it, oldest tag first. */
export function upstreamReleases(root: string, base: string, ref: string): Map<string, string> {
  const out = new Map<string, string>();
  const tags = git(root, "tag", "--list", "v*", "desktop-v*", "--sort=creatordate", "--contains", base, "--merged", ref)
    .split("\n")
    .filter(Boolean);
  for (const tag of tags)
    for (const sha of git(root, "log", "--format=%H", `${base}..${tag}`).split("\n").filter(Boolean))
      if (!out.has(sha)) out.set(sha, tag);
  return out;
}

function git(root: string, ...args: string[]) {
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
}

const FORMAT = "--format=%H%x09%P%x09%ad%x09%s";

function parse(line: string): { sha: string; parents: string[]; date: string; subject: string } {
  const [sha = "", parents = "", date = "", ...subject] = line.split("\t");
  return { sha, parents: parents.split(" ").filter(Boolean), date, subject: subject.join("\t") };
}

const plain = (root: string, ...args: string[]): Commit[] =>
  git(root, "log", "--date=short", FORMAT, ...args)
    .split("\n")
    .filter(Boolean)
    .map((l) => {
      const p = parse(l);
      return { sha: p.sha, date: p.date, subject: p.subject };
    });

export function readCommits(root: string, base = FORK_BASE, head = "HEAD"): Commit[] {
  const lines = git(root, "log", "--first-parent", "--reverse", "--date=short", FORMAT, `${base}..${head}`)
    .split("\n")
    .filter(Boolean);
  return lines.map((line) => {
    const { sha, parents, date, subject } = parse(line);
    if (parents.length < 2) return { sha, date, subject };
    return { sha, date, subject, merged: plain(root, "--no-merges", "--reverse", `${parents[0]}..${parents[1]}`) };
  });
}

/** The upstream commit the newest upstream sync on HEAD's first-parent line merged, or null without one. */
export function lastSyncedUpstream(root: string, head = "HEAD"): string | null {
  const line = git(root, "log", "--first-parent", "--merges", FORMAT, `${FORK_BASE}..${head}`)
    .split("\n")
    .filter(Boolean)
    .map(parse)
    .find((c) => UPSTREAM_SYNC.test(c.subject));
  return line?.parents[1] ?? null;
}

export const UPSTREAM_FILE = join(import.meta.dir, "upstream.json");
export const readUpstreamFile = (): UpstreamFile => JSON.parse(readFileSync(UPSTREAM_FILE, "utf8")) as UpstreamFile;

if (import.meta.main) {
  const root = join(import.meta.dir, "..", "..");
  const at = process.argv.indexOf("--upstream");
  const ref = at > 0 ? (process.argv[at + 1] ?? "") : "upstream/main";
  if (spawnSync("git", ["rev-parse", "--verify", "-q", ref], { cwd: root }).status !== 0)
    throw new Error(`no ${ref}: fetch upstream first (git fetch upstream main)`);
  const file = readUpstreamFile();
  const synced = lastSyncedUpstream(root);
  if (synced && !synced.startsWith(file.synced.sha))
    throw new Error(`the newest upstream sync merged ${synced.slice(0, 10)}: update synced in ${UPSTREAM_FILE}`);
  const head = git(root, "rev-parse", "--short=10", "HEAD").trim();
  const checked = parse(git(root, "log", "-1", "--date=short", FORMAT, ref).trim());
  const releases = groupReleases(readCommits(root));
  const notMerged = notMergedOf(
    plain(root, "--no-merges", `HEAD..${ref}`),
    file,
    upstreamReleases(root, file.synced.sha, ref),
  );
  const unreviewed = notMerged.filter((n) => n.reason === "pending");
  if (unreviewed.length > 0)
    console.warn(
      `${unreviewed.length} upstream commits have no reason yet: add each to reviewed in ${UPSTREAM_FILE}\n${unreviewed
        .map((n) => `  ${n.sha} ${n.subject}`)
        .join("\n")}`,
    );
  const fork = {
    upstream: file.upstream,
    synced: file.synced,
    checked: { sha: checked.sha.slice(0, 10), date: checked.date },
    labels: file.labels,
    differences: file.differences,
    dropped: file.dropped.map(({ what, why }) => ({ what, why })),
    plans: file.plans,
    notMerged,
  };
  const out = join(root, "apps/mobile/src/features/me/fork-changes.json");
  writeFileSync(out, `${JSON.stringify({ head, releases, fork }, null, 2)}\n`);
  console.log(
    `${out}: ${releases.length} releases, ${releases.reduce((n, r) => n + r.changes.length, 0)} changes, ${notMerged.length} upstream commits not merged`,
  );
}
