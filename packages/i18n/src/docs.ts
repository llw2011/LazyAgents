import { guideUrl } from "./guide";
import type { AppLocale } from "./locale";

/** The public docs site (the landing): the same for every edition, self-hosted servers included. */
export const DOCS_SITE = "https://agentes.chat";

/** The landing's language folders: English at the root, Chinese under `zh/`, Portuguese under `pt/`. */
const FOLDER: Partial<Record<AppLocale, string>> = { en: "", "pt-BR": "pt/", "zh-Hans": "zh/" };

/**
 * A docs page (the index without `slug`) in `locale`, at a section. The install pages are this fork's guide, which
 * each server serves (`guideUrl`): on `server` when given, else as a path, right on the server's own pages.
 */
export const docsUrl = (locale: AppLocale, slug?: string, section?: string, server?: string | null) =>
  slug === "install-on-a-server" || slug === "run-on-your-computer" || slug === "workspace-computer"
    ? guideUrl(server, slug === "install-on-a-server" ? section : undefined)
    : `${DOCS_SITE}/${FOLDER[locale] ?? `${locale}/`}docs${slug ? `/${slug}` : ""}${section ? `#${section}` : ""}`;

/** Where LazyAgents's desktop app is downloaded: this fork's own releases (never upstream's download page). */
export const DOWNLOAD_URL = "https://github.com/llw2011/LazyAgents/releases";

/** The public changelog (What's new) in `locale`: Portuguese's page has its own name. */
export const changelogUrl = (locale: AppLocale) =>
  locale === "pt-BR" ? `${DOCS_SITE}/pt/atualizacoes` : `${DOCS_SITE}/${FOLDER[locale] ?? `${locale}/`}changelog`;
