/**
 * The first screen (ADR 0265 §2, LazyAgents: no cloud sign-in): a server found on this computer or the person's
 * Tailscale network shows on top with Sign in. Under it, the ways: run LazyAgents free on this computer (where the
 * build carries the server) and a server by its address (one the person or their team runs); installing on a server
 * is the line at the end. `adding` (the site's "Add a workspace", ADR 0154): its own title, the same layout. With a
 * server open under the layer, Back at the foot returns to it, as Esc does.
 *
 * The first run's frame (`Flow`): the team's sky behind the window, the brand on it, and all of this on a card in the
 * middle, the team drawn small at its top.
 */
import { Button, ComputerIcon, Icon, OptionLinks } from "@agenteschat/ui";
import { useTranslation } from "react-i18next";
import { useHost } from "../../app";
import { type Found, topFound } from "../../control/first-run";
import { serverName } from "../../control/server";
import { BrandFace } from "../../ui/bits";
import { ProblemLine, ServerGlyph, type ServerWays, useServerUse } from "./discovery";
import { FirstArt, FirstSky } from "./Flow";
import "./first-run.css";

export function Welcome({
  adding,
  canRunHere,
  found,
  ways,
  onHere,
  onCompany,
  onInstall,
  onLeave,
}: {
  adding: boolean;
  /** This build carries the server: "Run free on this computer" is offered. */
  canRunHere: boolean;
  /** Everything discovery found so far (the one offered on top is picked from it). */
  found: Found[];
  ways: ServerWays;
  onHere: () => void;
  onCompany: () => void;
  onInstall: () => void;
  /** Back to the server open under the layer (what Esc does here), when one is open. */
  onLeave?: () => void;
}) {
  const { t } = useTranslation();
  const host = useHost();
  const use = useServerUse(ways);
  const top = topFound(found, (server) => use.claimHere(server) !== null);

  return (
    <div className="dk-first dk-welcome" data-step={adding ? "add" : "welcome"}>
      <FirstSky />
      <span className="dk-welcome__brand" aria-hidden="true">
        <BrandFace size="sm" />
        LazyAgents
      </span>
      <div className="dk-first__stage">
        <div className="dk-first__card dk-welcome__card">
          {/* The team alone: no place is picked yet. */}
          <FirstArt place="here" computer={host.platform} />
          {(top || use.problem) && (
            <div className="dk-welcome__top">
              {top && (
                <div className="dk-first__rows dk-welcome__found">
                  <div className="dk-first__row">
                    <ServerGlyph where={top.where} />
                    <span className="dk-first__rowtext">
                      <b>
                        {top.where === "here"
                          ? t("desktop.first.welcome.foundHere")
                          : t("desktop.first.welcome.foundTailnet")}
                      </b>
                      {/* This computer's by what it is, never its address; one on the network by its address. */}
                      {top.problem === "no-owner" ? (
                        <small>{t("desktop.connect.foundNoOwner")}</small>
                      ) : top.where === "tailnet" ? (
                        <small>{serverName(top.server)}</small>
                      ) : null}
                    </span>
                    <Button
                      size="sm"
                      loading={use.checking === top.server}
                      disabled={use.checking !== null}
                      onClick={() => void use.pick(top)}
                    >
                      {top.problem === "no-owner" ? t("desktop.connect.setUp") : t("desktop.connect.go")}
                    </Button>
                  </div>
                </div>
              )}
              {use.problem && <ProblemLine problem={use.problem.problem} host={use.problem.host} />}
            </div>
          )}
          <h1 className="dk-first__h1">{t(adding ? "desktop.first.addTitle" : "desktop.first.welcome.title")}</h1>
          <p className="dk-first__lead">{t(adding ? "desktop.first.addLead" : "desktop.first.welcome.lead")}</p>
          <OptionLinks
            className="dk-first__links dk-welcome__ways"
            options={[
              ...(canRunHere
                ? [
                    {
                      value: "here",
                      leading: <ComputerIcon kind={host.platform} size={20} />,
                      title: t("desktop.first.welcome.here"),
                      description: t("desktop.first.welcome.hereText"),
                      onSelect: onHere,
                    },
                  ]
                : []),
              {
                value: "company",
                leading: <Icon name="globe" size={20} />,
                title: t("desktop.first.welcome.company"),
                description: t("desktop.first.welcome.companyText"),
                onSelect: onCompany,
              },
            ]}
          />
          <p className="dk-first__foot">
            {t("desktop.first.welcome.install")}{" "}
            <button type="button" className="ac-link dk-link" onClick={onInstall}>
              {t("desktop.first.welcome.installLink")}
            </button>
          </p>
          {onLeave && (
            <div className="dk-flow__foot">
              <Button onClick={onLeave}>{t("desktop.common.back")}</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
