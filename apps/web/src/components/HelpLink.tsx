import { docsUrl } from "@agenteschat/i18n/docs";
import type { HelpSlug } from "@agenteschat/i18n/help";
import type { ReactNode } from "react";

/**
 * A link to a help page of this server, read in the app (`/help/<slug>#<section>`; the install pages are this fork's
 * guide, which this server serves too), as a help line's link. It opens a new tab, so what the person was doing stays
 * as it is. Without children, a `<Trans>` tag fills it.
 */
export function HelpLink({ slug, section, children }: { slug: HelpSlug; section?: string; children?: ReactNode }) {
  return (
    <a
      href={docsUrl(slug, section, window.location.origin)}
      target="_blank"
      rel="noopener noreferrer"
      className="ac-link ac-link--muted"
    >
      {children}
    </a>
  );
}
