import { useAuthConfig } from "@agenteschat/client";
import { supportLineOf } from "@agenteschat/client/lib/errors";
import { useTranslation } from "react-i18next";
import { openFeedback } from "@/lib/feedback";
import { openHelp } from "@/lib/help-dialog";
import { useToast } from "@/lib/toast";
import { useSupportChat } from "./SupportChat";

/**
 * Help's four ways out (the desktop app's Help menu): the support chat, or where it has none, the server's support
 * email or who runs it; the Help center; feedback, or the chat where this server takes none; What's new. The last two
 * open the Help dialog over the page (`HelpDialogHost`), never a site.
 */
export function useHelpActions() {
  const { t } = useTranslation();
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
    helpCenter: () => openHelp({ kind: "index" }),
    sendFeedback: config?.feedback === true ? () => openFeedback() : contactUs,
    whatsNew: () => openHelp({ kind: "news" }),
  };
}
