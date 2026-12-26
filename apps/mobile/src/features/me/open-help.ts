import type { HelpSlug } from "@agenteschat/i18n/help";
import { serverUrl } from "@/lib/server";
import { router } from "@/ui/navigation";
import { openPage } from "../ai/parts";
import { helpDestination } from "./help-logic";

/** Opens a help page where the phone reads it: in the app, or the server's install guide in the browser. */
export function openHelp(slug: HelpSlug, section?: string) {
  const to = helpDestination(slug, section, serverUrl());
  if (to.kind === "web") openPage(to.href);
  else router.push(to.href as never);
}
