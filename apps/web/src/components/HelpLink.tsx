import { docsUrl, isGuidePage } from "@agenteschat/i18n/docs";
import type { HelpSlug } from "@agenteschat/i18n/help";
import type { ReactNode } from "react";
import { openHelp } from "@/lib/help-dialog";

/**
 * A link to a help page of this server (`/help/<slug>#<section>`), as a help line's link. A click opens the page in the
 * Help dialog over what the person is doing (`HelpDialogHost`); the address stays for a new tab or a copy. The install
 * pages are this fork's guide, which this server serves too: they open a new tab. Without children, a `<Trans>` tag
 * fills it.
 */
export function HelpLink({ slug, section, children }: { slug: HelpSlug; section?: string; children?: ReactNode }) {
  const guide = isGuidePage(slug);
  return (
    <a
      href={docsUrl(slug, section, window.location.origin)}
      {...(guide
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {
            onClick: (e) => {
              if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openHelp({ kind: "doc", slug, section });
            },
          })}
      className="ac-link ac-link--muted"
    >
      {children}
    </a>
  );
}
