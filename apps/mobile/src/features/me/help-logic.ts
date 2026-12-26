import type { ForkPart } from "@agenteschat/client/lib/local-help";
import { docsUrl, isGuidePage } from "@agenteschat/i18n/docs";
import type { HelpSlug } from "@agenteschat/i18n/help";

/** The routes of the phone's Help center and What's new (the words and the data are `@agenteschat/client/lib/local-help`). */
export const helpPageHref = (slug: HelpSlug) => `/me/help/${slug}`;
export const forkPartHref = (part: ForkPart) => `/me/whats-new/${part}`;

/**
 * Where a help link opens on the phone: the page in the app (`/me/help/<slug>`; the phone's pages have no section to
 * scroll to), or for the install pages the guide the server serves (`/docs/self-hosting`, in the browser).
 */
export const helpDestination = (slug: HelpSlug, section: string | undefined, server: string | null) =>
  isGuidePage(slug)
    ? ({ kind: "web", href: docsUrl(slug, section, server) } as const)
    : ({ kind: "page", href: helpPageHref(slug) } as const);
