import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, StyleSheet, View } from "react-native";
import { readValueSync, STORED, writeValue, writeValueSync } from "@/lib/storage";
import { GroupedFooter, GroupedList, GroupedRow } from "@/ui";
import release from "../../../ota-release.json";
import { useColors } from "../shared/hooks";
import {
  bytesRead,
  type DownloadPlan,
  downloadPlan,
  forward,
  megabytes,
  parsePendingSwitch,
  revisionOf,
  SLOW_AFTER_MS,
  type SwitchOutcome,
  switchOutcome,
  type UpdateManifestLike,
} from "./progress";

type Phase = "idle" | "checking" | "current" | "downloading" | "failed";

/** A failure's own words, short: the native message names what stopped (a refused asset, a timeout, a signature). */
const reasonOf = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e ?? "");
  return text.replace(/\s+/g, " ").trim().slice(0, 140) || "—";
};

/** How the switch asked for before this launch went, read once per run (`PendingSwitch`). */
const LAUNCH_OUTCOME: SwitchOutcome = switchOutcome(
  parsePendingSwitch(readValueSync(STORED.updateSwitch)),
  Updates.updateId,
  Updates.isEmergencyLaunch,
);

/**
 * Check for updates, with its real progress: the bytes read of what the update fetches (`progress.ts`), never going
 * back while it lasts. The download lands beside the running version and switches only on the restart the person
 * picks, whole (expo-updates launches an update only once each of its assets is there and verified). If the new
 * version can't start, expo-updates goes back to this one, and the next launch says so until it is read. A failure
 * stays on screen with its reason until the person tries again.
 */
export function UpdateSection() {
  const { t } = useTranslation();
  const c = useColors();
  const {
    isUpdatePending,
    isChecking,
    isDownloading,
    isRestarting,
    downloadProgress,
    availableUpdate,
    downloadedUpdate: pending,
    downloadError,
  } = Updates.useUpdates();
  const active = useRef(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [reason, setReason] = useState<string | null>(null);
  const [shown, setShown] = useState(0);
  const [slow, setSlow] = useState(false);
  const [outcome, setOutcome] = useState<SwitchOutcome>(LAUNCH_OUTCOME);
  const plan = useRef<DownloadPlan | null>(null);
  const moved = useRef(Date.now());
  const downloading = isDownloading || phase === "downloading";
  const busy = isChecking || downloading || isRestarting || phase === "checking";

  // A switch that went as asked is told once: forget it. One that went back stays until the person reads it.
  useEffect(() => {
    if (LAUNCH_OUTCOME?.kind === "switched") void writeValue(STORED.updateSwitch, null);
  }, []);

  // The download the app started at launch (checkAutomatically) gets the same plan as one started here.
  useEffect(() => {
    if (isDownloading && !plan.current && availableUpdate?.manifest)
      plan.current = downloadPlan(availableUpdate.manifest as UpdateManifestLike, Updates.localAssets ?? {});
  }, [isDownloading, availableUpdate]);

  useEffect(() => {
    if (!downloading) return;
    const read = bytesRead(downloadProgress ?? 0, plan.current).fraction;
    setShown((prev) => {
      if (read > prev) {
        moved.current = Date.now();
        setSlow(false);
      }
      return forward(prev, read);
    });
  }, [downloadProgress, downloading]);

  useEffect(() => {
    if (!downloading) return;
    moved.current = Date.now();
    const timer = setInterval(() => setSlow(Date.now() - moved.current > SLOW_AFTER_MS), 5_000);
    return () => clearInterval(timer);
  }, [downloading]);

  // A download the app started by itself that failed says why, as one started here does.
  useEffect(() => {
    if (downloadError && phase === "idle" && !isUpdatePending) {
      setReason(reasonOf(downloadError));
      setPhase("failed");
    }
  }, [downloadError, phase, isUpdatePending]);

  const check = async () => {
    if (active.current || busy) return;
    active.current = true;
    setReason(null);
    setSlow(false);
    setShown(0);
    plan.current = null;
    setPhase("checking");
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable && !found.isRollBackToEmbedded) {
        setPhase("current");
        return;
      }
      plan.current = found.isAvailable
        ? downloadPlan(found.manifest as UpdateManifestLike, Updates.localAssets ?? {})
        : null;
      setPhase("downloading");
      const downloaded = await Updates.fetchUpdateAsync();
      if (downloaded.isNew || downloaded.isRollBackToEmbedded) {
        setShown(1);
        setPhase("idle");
      } else setPhase("current");
    } catch (e) {
      setReason(reasonOf(e));
      setPhase("failed");
    } finally {
      active.current = false;
    }
  };

  const pendingRevision = revisionOf(pending?.manifest as UpdateManifestLike | undefined);
  const restart = () =>
    Alert.alert(t("mobile.updates.restart"), t("mobile.updates.restartBody"), [
      { text: t("mobile.common.cancel"), style: "cancel" },
      {
        text: t("mobile.updates.restart"),
        onPress: () => {
          if (pending?.updateId)
            writeValueSync(
              STORED.updateSwitch,
              JSON.stringify({
                from: Updates.updateId,
                to: pending.updateId,
                revision: pendingRevision,
                at: Date.now(),
              }),
            );
          void Updates.reloadAsync().catch((e: unknown) => {
            void writeValue(STORED.updateSwitch, null);
            setReason(reasonOf(e));
            setPhase("failed");
          });
        },
      },
    ]);

  const total = plan.current?.bytes ?? 0;
  const percent = Math.floor(shown * 100);
  const progressText =
    total > 0
      ? t("mobile.updates.progress", {
          percent,
          done: megabytes(total * shown),
          total: megabytes(total),
        })
      : t("mobile.updates.progressPlain", { percent });
  const status = !Updates.isEnabled
    ? t("mobile.updates.disabled")
    : isRestarting
      ? t("mobile.updates.switching")
      : isUpdatePending
        ? pendingRevision
          ? t("mobile.updates.readyNamed", { revision: pendingRevision })
          : t("mobile.updates.ready")
        : downloading
          ? slow
            ? `${progressText}\n${t("mobile.updates.slow")}`
            : progressText
          : isChecking || phase === "checking"
            ? t("mobile.updates.checking")
            : phase === "failed"
              ? t("mobile.updates.failedReason", { reason: reason ?? "—" })
              : t(`mobile.updates.${phase}`);
  const bar = downloading || phase === "failed" || (isUpdatePending && shown > 0);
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
        {outcome ? (
          <GroupedRow
            label={
              outcome.kind === "switched"
                ? t("mobile.updates.switched", { revision: outcome.revision ?? release.revision })
                : t("mobile.updates.rolledBackTitle")
            }
            sub={
              outcome.kind === "rolledBack"
                ? t("mobile.updates.rolledBack", { revision: outcome.revision ?? "—" })
                : undefined
            }
            subLines={0}
            onPress={() => {
              setOutcome(null);
              void writeValue(STORED.updateSwitch, null);
            }}
          />
        ) : null}
        <GroupedRow
          label={t(
            isUpdatePending
              ? "mobile.updates.restart"
              : phase === "failed"
                ? "mobile.common.retry"
                : "mobile.updates.check",
          )}
          sub={status}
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
      {bar ? (
        <View
          style={[styles.track, { backgroundColor: c.separator }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
        >
          <View
            style={[
              styles.fill,
              { width: `${Math.max(2, percent)}%`, backgroundColor: phase === "failed" ? c.danger : c.ok },
            ]}
          />
        </View>
      ) : null}
      <GroupedFooter>
        {isUpdatePending
          ? t("mobile.updates.atomic")
          : t(release.note === "first" ? "mobile.updates.first" : "mobile.updates.base")}
      </GroupedFooter>
      {Updates.isEmergencyLaunch ? <GroupedFooter>{t("mobile.updates.recovered")}</GroupedFooter> : null}
    </>
  );
}

const styles = StyleSheet.create({
  track: { height: 4, marginHorizontal: 16, marginTop: 8, borderRadius: 2, overflow: "hidden" },
  fill: { height: 4, borderRadius: 2 },
});
