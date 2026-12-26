import { guideUrl } from "./guide";

/**
 * The upstream project's site: the attribution line links to it (NOTICE). No help page and no changelog is read
 * there: this fork's own pages are `/help` and `/whats-new` on each server (`docsUrl`, `changelogUrl`), and a test
 * keeps every address of those two on a server.
 */
export const DOCS_SITE = "https://agentes.chat";

/** The pages that are this fork's guide, which each server serves (`guideUrl`), not help pages of the web app. */
export const isGuidePage = (slug?: string) =>
  slug === "install-on-a-server" || slug === "run-on-your-computer" || slug === "workspace-computer";

/** `server` (an address, with or without a trailing slash) as a prefix: "" without one, for a page of the server itself. */
const base = (server?: string | null) => (server ?? "").replace(/\/+$/, "");

/**
 * A help page (the Help center without `slug`) of `server`, read in its web app, at a section: `<server>/help/<slug>#<section>`.
 * The install pages are this fork's guide, which each server serves (`guideUrl`). Without `server` it is the path, which
 * is right on the server's own pages.
 */
export const docsUrl = (slug?: string, section?: string, server?: string | null) =>
  isGuidePage(slug)
    ? guideUrl(server, slug === "install-on-a-server" ? section : undefined)
    : `${base(server)}/help${slug ? `/${slug}` : ""}${section ? `#${section}` : ""}`;

/** Where LazyAgents's desktop app is downloaded: this fork's own releases (never upstream's download page). */
export const DOWNLOAD_URL = "https://github.com/llw2011/LazyAgents/releases";

/** What's new of `server`, read in its web app (`<server>/whats-new`). */
export const changelogUrl = (server?: string | null) => `${base(server)}/whats-new`;
