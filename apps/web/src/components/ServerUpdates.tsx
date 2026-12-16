import { type ServerRelease, useApi, useServerUpdates, useStartServerUpdate } from "@agenteschat/client";
import { errorText } from "@agenteschat/client/lib/errors";
import { formatShortDate } from "@agenteschat/client/lib/format";
import { Alert, Button, Card, CardHeader, Chip, Dialog, DialogBody, DialogFooter } from "@agenteschat/ui";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

/** How often the page asks whether the server came back, while it updates. */
const POLL_MS = 3000;
/** How long the page waits for the server before it says so (the script itself waits 240 s, then rolls back). */
const GIVE_UP_MS = 8 * 60_000;

type Phase =
  | { kind: "idle" }
  | { kind: "waiting"; to: string; from: string; since: number }
  | { kind: "rolledBack"; to: string; from: string }
  | { kind: "slow"; to: string };

/**
 * Server updates by hand (this fork): the installation's owner picks one of this fork's releases and the server
 * installs it (scripts/fork/update-native.sh in a launchd job of its own). Only the owner sees it, and only on a
 * native server that launchd runs.
 */
export function ServerUpdatesCard() {
  const { t, i18n } = useTranslation();
  const api = useApi();
  const updates = useServerUpdates();
  const start = useStartServerUpdate();
  const [ask, setAsk] = useState<ServerRelease | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [showLog, setShowLog] = useState(false);

  // While it updates: the server stops, so ask its health until it answers again, then read the version it runs.
  useEffect(() => {
    if (phase.kind !== "waiting") return;
    let live = true;
    const timer = setInterval(async () => {
      if (Date.now() - phase.since > GIVE_UP_MS) {
        if (live) setPhase({ kind: "slow", to: phase.to });
        return;
      }
      try {
        const health = await api.system.health();
        if (!live || health.status !== "ok" || !health.version) return;
        if (health.version === phase.to) {
          // The new web app comes with the new server.
          window.location.reload();
        } else if (health.version === phase.from && Date.now() - phase.since > 20_000) {
          const view = await api.system.serverUpdates();
          if (live && view && !view.updating) setPhase({ kind: "rolledBack", to: phase.to, from: phase.from });
        }
      } catch {
        // Down while it updates.
      }
    }, POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [api, phase]);

  const data = updates.data;
  if (!data) return null;
  const busy = data.updating || phase.kind === "waiting";
  const older = ask
    ? ask.version !== data.current &&
      data.releases.findIndex((r) => r.version === ask.version) >
        data.releases.findIndex((r) => r.version === data.current) &&
      data.releases.some((r) => r.version === data.current)
    : false;

  const install = (release: ServerRelease) =>
    start.mutate(release.version, {
      onSuccess: () => {
        setAsk(null);
        setPhase({ kind: "waiting", to: release.version, from: data.current, since: Date.now() });
      },
    });

  return (
    <Card aria-labelledby="sec-server-updates">
      <CardHeader
        id="sec-server-updates"
        icon="globe"
        title={t("settings.serverUpdates.title")}
        action={
          data.log.length > 0 ? (
            <Button variant="link" onClick={() => setShowLog(true)}>
              {t("settings.serverUpdates.log")}
            </Button>
          ) : undefined
        }
      />
      <div className="settings-rows">
        <p className="settings-row__status">{t("settings.serverUpdates.current", { version: data.current })}</p>
        {data.blocked && <Alert tone="neutral">{t(`settings.serverUpdates.blocked.${data.blocked}`)}</Alert>}
        {phase.kind === "waiting" && (
          <Alert tone="neutral">{t("settings.serverUpdates.updating", { version: phase.to })}</Alert>
        )}
        {phase.kind === "rolledBack" && (
          <Alert tone="danger">
            {t("settings.serverUpdates.rolledBack", { version: phase.to, previous: phase.from })}
          </Alert>
        )}
        {phase.kind === "slow" && (
          <Alert tone="neutral">{t("settings.serverUpdates.slow", { version: phase.to })}</Alert>
        )}
        {start.error && phase.kind === "idle" && (
          <Alert tone="danger">{t("settings.serverUpdates.failed", { reason: errorText(t, start.error) })}</Alert>
        )}
        {data.releases.length === 0 && !data.blocked && (
          <p className="settings-row__status">{t("settings.serverUpdates.none")}</p>
        )}
        {data.releases.map((release) => {
          const current = release.version === data.current;
          return (
            <div className="settings-row ac-actrow" key={release.version}>
              <div className="settings-row__text ac-actrow__text">
                <span className="settings-row__label">
                  {release.version} {release.prerelease && <Chip>{t("settings.serverUpdates.beta")}</Chip>}{" "}
                  {current && <Chip>{t("settings.serverUpdates.running")}</Chip>}
                </span>
                {release.publishedAt && (
                  <span className="settings-row__status">{formatShortDate(i18n.language, release.publishedAt)}</span>
                )}
              </div>
              <div className="settings-row__control">
                <Button
                  size="sm"
                  variant={current ? "ghost" : "default"}
                  disabled={current || busy || data.blocked !== null}
                  onClick={() => setAsk(release)}
                >
                  {t("settings.serverUpdates.install")}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      <Dialog
        open={ask !== null}
        onOpenChange={(open) => !open && setAsk(null)}
        title={t("settings.serverUpdates.confirmTitle", { version: ask?.version ?? "" })}
        description={t("settings.serverUpdates.confirmText")}
        closeLabel={t("common.close")}
        size="sm"
      >
        <DialogBody>{older && <Alert tone="neutral">{t("settings.serverUpdates.older")}</Alert>}</DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAsk(null)}>
            {t("common.cancel")}
          </Button>
          <Button disabled={start.isPending || !ask} onClick={() => ask && install(ask)}>
            {t("settings.serverUpdates.install")}
          </Button>
        </DialogFooter>
      </Dialog>
      <Dialog
        open={showLog}
        onOpenChange={setShowLog}
        title={t("settings.serverUpdates.log")}
        closeLabel={t("common.close")}
        size="md"
      >
        <DialogBody>
          <pre className="md__code" style={{ margin: 0, maxHeight: 420 }}>
            {data.log.join("\n")}
          </pre>
        </DialogBody>
      </Dialog>
    </Card>
  );
}
