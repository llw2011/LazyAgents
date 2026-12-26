import type { ForkPart } from "@agenteschat/client/lib/local-help";
import type { HelpSlug } from "@agenteschat/i18n/help";

/** Where the Help center or What's new is read: its list, a help page (at a section), What's new, or a part of it. */
export type HelpPlace =
  | { kind: "index" }
  | { kind: "doc"; slug: HelpSlug; section?: string }
  | { kind: "news" }
  | { kind: "part"; part: ForkPart };

/** The page of this app that shows `place` on its own (`/help/memory#folders`): its link, for a new tab or a share. */
export function placeHref(place: HelpPlace): string {
  switch (place.kind) {
    case "index":
      return "/help";
    case "doc":
      return `/help/${place.slug}${place.section ? `#${place.section}` : ""}`;
    case "news":
      return "/whats-new";
    case "part":
      return `/whats-new/${place.part}`;
  }
}

/** The place Back returns to: a page to the list, a part to What's new; the lists have none. */
export function placeBack(place: HelpPlace): HelpPlace | null {
  if (place.kind === "doc") return { kind: "index" };
  if (place.kind === "part") return { kind: "news" };
  return null;
}

/*
 * Opening the Help dialog from anywhere (the Help menu, a help link, the desktop app's menu bar): one dialog over the
 * page the person is on, drawn once by `HelpDialogHost`. The same pattern as `openFeedback`.
 */
type Listener = () => void;
let open: { n: number; place: HelpPlace } | null = null;
let seq = 0;
const listeners = new Set<Listener>();
const tell = () => {
  for (const l of listeners) l();
};

export function openHelp(place: HelpPlace = { kind: "index" }) {
  open = { n: ++seq, place };
  tell();
}
export function closeHelp() {
  open = null;
  tell();
}
export const helpOpen = () => open;
export function onHelpOpen(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
