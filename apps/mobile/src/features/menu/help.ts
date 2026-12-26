import { useAuthConfig } from "@agenteschat/client";
import { useTranslation } from "react-i18next";
import type { RowMenuItem } from "@/ui";
import { router } from "@/ui/navigation";
import { type HelpRow, helpRows } from "../me/logic";
import { SUPPORT_CHAT_ROUTE } from "../me/support-chat";

/** Help as the menu's button lists it: Você's own rows, with the words and icons they have there. */
export function useHelpItems(): RowMenuItem[] {
  const { t } = useTranslation();
  const server = useAuthConfig().data;
  // The Help center and What's new are pages of the app (as in Você); the support chat and the feedback form are sheets.
  const items: Record<HelpRow, RowMenuItem> = {
    contact: {
      label: t("supportChat.open"),
      icon: "comment",
      onPress: () => router.push(SUPPORT_CHAT_ROUTE as never),
    },
    docs: { label: t("mobile.me.helpCenter"), icon: "book", onPress: () => router.push("/me/help" as never) },
    feedback: { label: t("feedback.open"), icon: "message", onPress: () => router.push("/feedback") },
    news: { label: t("mobile.me.whatsNew"), icon: "sparkle", onPress: () => router.push("/me/whats-new" as never) },
  };
  return helpRows(server).map((row) => items[row]);
}
