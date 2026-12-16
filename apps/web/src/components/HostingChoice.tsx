import {
  checkServer,
  HOSTING_FOOT,
  HOSTING_POINTS,
  helpUrl,
  normalizeServer,
  serverHost,
} from "@agenteschat/client/lib/server";
import { DOWNLOAD_URL } from "@agenteschat/i18n/docs";
import { Button, Dialog, DialogBody, DialogFooter, Field, Icon, Input } from "@agenteschat/ui";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import "./hosting.css";

/** What a server of one's own looks like typed: the example in the address field. */
const EXAMPLE_HOST = "agentes.example.com";

/** What a server of one's own asks of you, each with its line icon, and the license under them. */
function Points() {
  const { t } = useTranslation();
  return (
    <span className="hosting-points">
      {HOSTING_POINTS.own.map(([key, icon]) => (
        <span key={key} className="ac-iconline">
          <Icon name={icon} size={14} />
          {t(key)}
        </span>
      ))}
      <span className="hosting-points__foot">{t(HOSTING_FOOT.own)}</span>
    </span>
  );
}

/**
 * "Where is your workspace?" from the sign-in's Change: the address of the team's own server, checked before the
 * page goes there, and what having one asks of you. "Don't have one yet?" lists the two ways to have one. `here`:
 * the server this page is on.
 */
export function HostingSheet({
  open,
  onOpenChange,
  here,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  here: string;
}) {
  const { t, i18n } = useTranslation();
  const [address, setAddress] = useState(serverHost(here));
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [getting, setGetting] = useState(false);

  const go = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const server = normalizeServer(address);
    if (!server) return setError(t("hosting.own.invalid"));
    if (server === here) return onOpenChange(false);
    setChecking(true);
    const check = await checkServer(server);
    setChecking(false);
    if (!check.ok) return setError(t("hosting.own.unreachable", { host: serverHost(server) }));
    window.location.assign(`${check.server}/login`);
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title={t("hosting.title")}
        closeLabel={t("common.close")}
        size="sm"
        className="hosting-sheet"
      >
        <form onSubmit={(e) => void go(e)} noValidate>
          <DialogBody className="hosting-sheet__body">
            <Field label={t("hosting.own.address")} error={error ?? undefined}>
              <Input
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setError(null);
                }}
                placeholder={EXAMPLE_HOST}
                inputMode="url"
                autoComplete="url"
                spellCheck={false}
                invalid={error !== null}
                autoFocus
              />
            </Field>
            <Points />
            <p className="hosting-sheet__none">
              {t("hosting.own.none")}{" "}
              <button type="button" className="ac-link" onClick={() => setGetting(true)}>
                {t("hosting.own.noneLink")}
              </button>
            </p>
          </DialogBody>
          <DialogFooter>
            <Button type="submit" variant="primary" size="lg" block loading={checking}>
              {t("hosting.own.connect")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <GetServerDialog open={getting} onOpenChange={setGetting} locale={i18n.language} />
    </>
  );
}

/**
 * "Ainda não tem um?": the two ways to have a server of one's own, each with where it goes on the docs site (a
 * server for a team, always on; or the desktop app on one's own computer, no Docker).
 */
export function GetServerDialog({
  open,
  onOpenChange,
  locale,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
}) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("hosting.get.title")}
      closeLabel={t("common.close")}
      size="sm"
    >
      <DialogBody className="hosting-get">
        <section className="hosting-get__way">
          <span className="hosting-get__head ac-iconline">
            <Icon name="globe" size={16} />
            <b>{t("hosting.get.server")}</b>
          </span>
          <span className="hosting-get__text">{t("hosting.get.serverText")}</span>
          <span className="hosting-get__acts ac-acts">
            <Button asChild size="sm">
              <a
                href={helpUrl("install-on-a-server", locale, undefined, window.location.origin)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("hosting.get.serverAction")}
              </a>
            </Button>
          </span>
        </section>
        <section className="hosting-get__way">
          <span className="hosting-get__head ac-iconline">
            <Icon name="computer" size={16} />
            <b>{t("hosting.get.here")}</b>
          </span>
          <span className="hosting-get__text">{t("hosting.get.hereText")}</span>
          <span className="hosting-get__acts ac-acts">
            <Button asChild size="sm" variant="primary">
              <a href={DOWNLOAD_URL} target="_blank" rel="noopener noreferrer">
                {t("hosting.get.download")}
              </a>
            </Button>
            <Button asChild size="sm">
              <a
                href={helpUrl("run-on-your-computer", locale, undefined, window.location.origin)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("hosting.get.how")}
              </a>
            </Button>
          </span>
        </section>
      </DialogBody>
    </Dialog>
  );
}
