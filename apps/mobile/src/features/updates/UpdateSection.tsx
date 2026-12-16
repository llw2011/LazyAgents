import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";
import { GroupedFooter, GroupedList, GroupedRow } from "@/ui";
import release from "../../../ota-release.json";

/** A downloaded update waits for a restart chosen by the person; it never interrupts a conversation. */
export function UpdateSection() {
  const { t } = useTranslation();
  const { isUpdatePending, isChecking, isDownloading } = Updates.useUpdates();
  const active = useRef(false);
  const [status, setStatus] = useState<"idle" | "checking" | "downloading" | "current" | "failed">("idle");
  const busy = isChecking || isDownloading || status === "checking" || status === "downloading";
  const restart = () =>
    Alert.alert(t("mobile.updates.restart"), t("mobile.updates.restartBody"), [
      { text: t("mobile.common.cancel"), style: "cancel" },
      {
        text: t("mobile.updates.restart"),
        onPress: () => {
          void Updates.reloadAsync().catch(() => setStatus("failed"));
        },
      },
    ]);
  const check = async () => {
    if (active.current || busy) return;
    active.current = true;
    setStatus("checking");
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable && !found.isRollBackToEmbedded) {
        setStatus("current");
        return;
      }
      setStatus("downloading");
      const downloaded = await Updates.fetchUpdateAsync();
      setStatus(downloaded.isNew || downloaded.isRollBackToEmbedded ? "idle" : "current");
    } catch {
      setStatus("failed");
    } finally {
      active.current = false;
    }
  };
  const message = !Updates.isEnabled
    ? "disabled"
    : isUpdatePending
      ? "ready"
      : isDownloading || status === "downloading"
        ? "downloading"
        : isChecking
          ? "checking"
          : status;
  return (
    <>
      <GroupedList>
        <GroupedRow label={t("mobile.updates.appVersion")} value={Constants.expoConfig?.version ?? "—"} />
        <GroupedRow
          label={t("mobile.updates.revision")}
          value={release.revision}
          sub={t(Updates.isEmbeddedLaunch ? "mobile.updates.embedded" : "mobile.updates.remote")}
          subLines={0}
        />
        <GroupedRow
          label={t(isUpdatePending ? "mobile.updates.restart" : "mobile.updates.check")}
          sub={t(`mobile.updates.${message}`)}
          subLines={0}
          disabled={!Updates.isEnabled || busy}
          onPress={
            isUpdatePending
              ? restart
              : () => {
                  void check();
                }
          }
        />
      </GroupedList>
      <GroupedFooter>{t(release.note === "first" ? "mobile.updates.first" : "mobile.updates.base")}</GroupedFooter>
      {Updates.isEmergencyLaunch ? <GroupedFooter>{t("mobile.updates.recovered")}</GroupedFooter> : null}
    </>
  );
}
