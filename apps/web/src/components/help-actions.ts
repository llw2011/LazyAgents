import { useAuthConfig } from "@agenteschat/client";
import { supportLineOf } from "@agenteschat/client/lib/errors";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { openFeedback } from "@/lib/feedback";
import { useToast } from "@/lib/toast";
import { useSupportChat } from "./SupportChat";

/**
 * Help's four ways out (the desktop app's Help menu): the support chat, or where it has none, the server's support
 * email or who runs it; the Help center; feedback, or the chat where this server takes none; What's new. The last two
 * are pages of this app (`/help`, `/whats-new`), never a site.
 */
export function useHelpActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const config = useAuthConfig().data;
  const support = useSupportChat();
  const contactUs = () => {
    if (support.chat) return support.show(true);
    const line = supportLineOf(config);
    if (line === "ask") toast.show(t("support.ask"));
    else if (line) window.location.assign(`mailto:${line.email}`);
  };
  return {
    contactUs,
    helpCenter: () => void navigate({ to: "/help" }),
    sendFeedback: config?.feedback === true ? () => openFeedback() : contactUs,
    whatsNew: () => void navigate({ to: "/whats-new" }),
  };
}
