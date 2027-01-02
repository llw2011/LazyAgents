import { useAuthConfig } from "@agenteschat/client";
import { useTranslation } from "react-i18next";
import type { IconName } from "@/ui";
import { router } from "@/ui/navigation";
import { type HelpRow, helpRows } from "../me/logic";
import { SUPPORT_CHAT_ROUTE } from "../me/support-chat";
import { chooseAction } from "../settings/parts";

/** What helps, picked at the finger: who answers, the help center, what one has to say and what is new. */
export function useHelp(): () => void {
  const { t } = useTranslation();
  const server = useAuthConfig().data;
  // The Help center and What's new are pages of the app (this fork's own); the support chat and the feedback form are sheets.
  const rows: Record<HelpRow, { label: string; icon: IconName; onPress: () => void }> = {
    contact: {
      label: t("supportChat.open"),
      icon: "comment",
      onPress: () => router.push(SUPPORT_CHAT_ROUTE as never),
    },
    docs: { label: t("mobile.me.helpCenter"), icon: "book", onPress: () => router.push("/me/help" as never) },
    feedback: { label: t("feedback.open"), icon: "message", onPress: () => router.push("/feedback") },
    news: { label: t("mobile.me.whatsNew"), icon: "sparkle", onPress: () => router.push("/me/whats-new" as never) },
  };
  return () =>
    chooseAction(
      t("mobile.me.help"),
      helpRows(server).map((row) => rows[row]),
      t("mobile.common.cancel"),
    );
}
