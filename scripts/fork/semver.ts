/**
 * Semver order for LazyAgents' releases (prereleases included: 0.0.1-beta.1 < 0.0.1-beta.2 < 0.0.1-beta.10 < 0.0.1),
 * and the newest `v<semver>` release in a GitHub release list, drafts left out and prereleases kept (beta is the
 * channel for now; GitHub's releases/latest skips prereleases). scripts/fork/update-native.sh carries the same code;
 * fork-guard.test.ts keeps them equal.
 *
 *   bun scripts/fork/semver.ts newest <releases.json>   prints the newest release's tag
 *   bun scripts/fork/semver.ts compare <a> <b>          prints -1, 0 or 1
 */
import { readFileSync } from "node:fs";

// --- semver: begin (copied into update-native.sh) ---
const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/;

/** -1, 0 or 1 by semver precedence; null when either isn't a semver version. */
export function compareVersions(a: string, b: string): number | null {
  const pa = SEMVER.exec(a.trim());
  const pb = SEMVER.exec(b.trim());
  if (!pa || !pb) return null;
  for (let i = 1; i <= 3; i++) {
    const x = Number(pa[i]);
    const y = Number(pb[i]);
    if (x !== y) return x < y ? -1 : 1;
  }
  const xs = pa[4] ? pa[4].split(".") : [];
  const ys = pb[4] ? pb[4].split(".") : [];
  if (!xs.length || !ys.length) return xs.length === ys.length ? 0 : xs.length ? -1 : 1;
  for (let i = 0; i < Math.max(xs.length, ys.length); i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) {
      if (Number(x) !== Number(y)) return Number(x) < Number(y) ? -1 : 1;
    } else if (xn !== yn) return xn ? -1 : 1;
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** The newest release's tag among `v<semver>` releases that aren't drafts; null without one. */
export function newestRelease(releases: { tag_name?: unknown; draft?: unknown }[]): string | null {
  let best: string | null = null;
  for (const r of releases) {
    if (r.draft === true || typeof r.tag_name !== "string" || !r.tag_name.startsWith("v")) continue;
    if (compareVersions(r.tag_name, "0.0.0") === null) continue;
    if (best === null || (compareVersions(r.tag_name, best) ?? 0) > 0) best = r.tag_name;
  }
  return best;
}
// --- semver: end ---

if (import.meta.main) {
  const [cmd, a = "", b = ""] = process.argv.slice(2);
  if (cmd === "newest") {
    const tag = newestRelease(JSON.parse(readFileSync(a, "utf8")));
    if (!tag) process.exit(1);
    console.log(tag);
  } else if (cmd === "compare") {
    const c = compareVersions(a, b);
    if (c === null) process.exit(1);
    console.log(c);
  } else {
    console.error("Usage: bun scripts/fork/semver.ts newest <releases.json> | compare <a> <b>");
    process.exit(2);
  }
}
