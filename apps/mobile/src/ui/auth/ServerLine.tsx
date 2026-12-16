import { serverHost } from "@agenteschat/client/lib/server";
import { useTranslation } from "react-i18next";
import { accountLabel, setServer, useServer, useServerToReturn } from "@/lib/server";
import { AuthLink } from "./AuthLink";

/**
 * Signed in on another server (this one added from Workspaces): "Voltar para …" under the sign-in goes back to it,
 * still signed in there. Where this sign-in goes is the bar's button (`ServerMenu.tsx`).
 */
export function ReturnToServer() {
  const { t } = useTranslation();
  const back = useServerToReturn();
  if (!back) return null;
  return (
    <AuthLink
      label={t("mobile.auth.server.backTo", { host: accountLabel(back) ?? serverHost(back) })}
      onPress={() => void setServer(back)}
    />
  );
}
