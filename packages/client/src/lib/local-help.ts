import { DOWNLOAD_URL } from "@agenteschat/i18n/docs";
import { HELP_PAGES, type HelpSlug, isHelpSlug } from "@agenteschat/i18n/help";
import forkChanges from "./fork-changes.json";

/**
 * The Help center and What's new, read in the apps (the phone's Você, the web app and the desktop app's server pages; no site opens): the help pages the app ships
 * (`packages/i18n/src/help`) and this fork's own changes (`fork-changes.json`). Pure, so the tests run it.
 */

/** The help pages a self-hosted server's app lists, in the site's order: the Cloud's own pages stay out. */
export const LOCAL_HELP_PAGES = (Object.keys(HELP_PAGES) as HelpSlug[]).filter((slug) => HELP_PAGES[slug] !== "cloud");

/** Where a link in a help page goes: another page in the app, a web page, or nowhere (a site path the app lacks). */
export type HelpLinkTarget =
  | { kind: "page"; slug: HelpSlug; section?: string }
  | { kind: "web"; href: string }
  | { kind: "none" };

/** The site's own paths a page links to, as the app has them. */
const SITE_PATHS: Record<string, HelpLinkTarget> = {
  "/download": { kind: "web", href: DOWNLOAD_URL },
  "/docs/self-hosting": { kind: "page", slug: "install-on-a-server" },
};

export function helpLinkTarget(href: string): HelpLinkTarget {
  if (/^https:\/\//.test(href)) return { kind: "web", href };
  if (/^mailto:|@/.test(href)) return { kind: "web", href: href.startsWith("mailto:") ? href : `mailto:${href}` };
  const [path = "", section] = href.split("#");
  const help = /^\/help\/([^/?#]+)$/.exec(path);
  if (help?.[1] && isHelpSlug(help[1]))
    return section ? { kind: "page", slug: help[1], section } : { kind: "page", slug: help[1] };
  return SITE_PATHS[path] ?? { kind: "none" };
}

/** A change of this fork, as `scripts/fork/whats-new.ts` writes it. */
export interface ForkChange {
  date: string;
  /** feat, fix, merge, upstream, release… */
  kind: string;
  scope?: string;
  text: string;
}

/** A release of this fork and what came in since the one before; `version` null for what isn't released yet. */
export interface ForkRelease {
  version: string | null;
  date: string;
  note?: string;
  changes: ForkChange[];
}

/** Words in Chinese and English (`scripts/fork/upstream.json`). */
export interface ForkWords {
  zh: string;
  en: string;
}

/** The fork from upstream: how it differs, what it leaves out and why, and the upstream commits not merged. */
export interface ForkFromUpstream {
  upstream: string;
  synced: { sha: string; label: string; date: string };
  checked: { sha: string; date: string };
  labels: Record<
    | "section"
    | "differences"
    | "dropped"
    | "notMerged"
    | "synced"
    | "checked"
    | "notMergedNote"
    | "released"
    | "unreleased",
    ForkWords
  >;
  differences: { title: ForkWords; text: ForkWords }[];
  dropped: { what: ForkWords; why: ForkWords }[];
  plans: Record<ForkPlan, ForkWords>;
  notMerged: ForkNotMerged[];
}

/** What the next sync does with an upstream commit (`scripts/fork/upstream.json`). */
export type ForkPlan = "merge" | "change" | "apk" | "never" | "review";

/** An upstream commit not merged: its plan, why, and the first upstream release that has it. */
export interface ForkNotMerged {
  sha: string;
  date: string;
  subject: string;
  reason: string;
  plan: ForkPlan;
  why: ForkWords;
  note?: ForkWords;
  release: string | null;
}

export interface ForkChanges {
  head: string;
  releases: ForkRelease[];
  fork: ForkFromUpstream;
}

/** What `scripts/fork/whats-new.ts` wrote: this fork's releases and how it parts from upstream. */
export const FORK_CHANGES = forkChanges as ForkChanges;

/** A release's heading: its version, or "main" for what isn't released yet. */
export const releaseHeading = (r: ForkRelease) => `${r.version ?? "main"} · ${r.date}`;

/** The fork's words in the app's language: Chinese on a Chinese phone, English on every other. */
export const forkWords = (w: ForkWords, language: string) => (language.toLowerCase().startsWith("zh") ? w.zh : w.en);

/** The parts of "Fork from upstream", each a page of What's new. */
export const FORK_PARTS = ["differences", "dropped", "not-merged"] as const;
export type ForkPart = (typeof FORK_PARTS)[number];
export const isForkPart = (part: string): part is ForkPart => (FORK_PARTS as readonly string[]).includes(part);

/** The order plans are shown in: what needs a decision or work first, what is plainly merged last. */
export const PLAN_ORDER: ForkPlan[] = ["review", "change", "apk", "never", "merge"];

/** The commits not merged, grouped by plan (`PLAN_ORDER`) and then by reason, in the order each reason first comes. */
export function notMergedByReason(fork: ForkFromUpstream) {
  const groups = new Map<string, { plan: ForkPlan; why: ForkWords; commits: ForkNotMerged[] }>();
  for (const n of fork.notMerged) {
    const group = groups.get(n.reason) ?? { plan: n.plan, why: n.why, commits: [] };
    group.commits.push(n);
    groups.set(n.reason, group);
  }
  return [...groups.values()].sort((a, b) => PLAN_ORDER.indexOf(a.plan) - PLAN_ORDER.indexOf(b.plan));
}
