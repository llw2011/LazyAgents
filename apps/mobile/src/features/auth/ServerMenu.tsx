import { serverHost } from "@agenteschat/client/lib/server";
import { useTranslation } from "react-i18next";
import { accountLabel, setServer, useServer, useServerToReturn } from "@/lib/server";
import type { HeaderAction, HeaderMenuItem } from "@/ui/headerActions";
import { router } from "@/ui/navigation";

/**
 * Where the sign-in goes, as the first screen's bar button: the host of the team's own server, its menu the other
 * places (the system's menu on iOS, Material 3's on Android): "My server…", which opens the address screen (it also
 * scans); the QR code a team's computer shows; and, signed in on another server already, the way back to it.
 * LazyAgents has no hosted Cloud, so there is no Cloud row and no "how to get a server" sheet.
 */
export function useServerMenu(): HeaderAction {
  const { t } = useTranslation();
  const server = useServer();
  const back = useServerToReturn();
  const host = server ? serverHost(server) : "";
  const menu: HeaderMenuItem[] = [
    {
      label: host || t("mobile.auth.server.menuOwn"),
      icon: "server",
      sf: "server.rack",
      checked: Boolean(host),
      onPress: () => router.push("/server"),
    },
    {
      label: t("mobile.auth.server.scan"),
      icon: "camera",
      sf: "qrcode.viewfinder",
      onPress: () => router.push("/scan"),
    },
    ...(back
      ? [
          {
            label: t("mobile.auth.server.backTo", { host: accountLabel(back) ?? serverHost(back) }),
            icon: "back" as const,
            sf: "arrow.uturn.backward" as const,
            onPress: () => void setServer(back),
          },
        ]
      : []),
  ];
  for (const item of menu) item.section ??= "where";
  return {
    icon: "server",
    sf: "server.rack",
    label: host || t("mobile.auth.server.menuOwn"),
    accessibilityLabel: host ? t("mobile.auth.server.footOn", { host }) : t("mobile.auth.server.menuOwn"),
    text: true,
    menu,
    menuTitle: t("mobile.auth.server.menuTitle"),
    onPress: () => undefined,
  };
}
