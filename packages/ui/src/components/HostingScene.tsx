import { type CSSProperties, useMemo } from "react";
import { cx } from "../cx";
import { HOSTING_CAST, teamSky } from "../sky/team";
import { Avatar } from "./Avatar";
import { ComputerPortrait } from "./Computer";
import { PixelSky } from "./PixelSky";

/** A workspace runs on this computer, or on one that stays on. */
export type Place = "here" | "box";

/**
 * The desktop app's "Onde seu workspace vai ficar?" drawn (ADR 0066 §1, amended 2026-11-14): the team under the place
 * picked, day in both: this computer as its portrait (`computer`), one always on as the server tower.
 * Decorative: the words beside it say the same.
 */
export function PlaceScene({
  place,
  computer = "mac",
  shape = "tall",
}: {
  place: Place;
  computer?: "mac" | "windows" | "linux";
  shape?: "band" | "tall";
}) {
  const options = useMemo(() => teamSky(1), []);
  return (
    <div className={cx("ac-hosting", `ac-hosting--${shape}`, "ac-place")} data-place={place} aria-hidden="true">
      <PixelSky options={options} />
      <div className="ac-hosting__row">
        <span className="ac-hosting__cast" data-awake="">
          {HOSTING_CAST.map((a, i) => (
            <span key={a.name} className="ac-hosting__agent" style={{ "--i": i } as CSSProperties}>
              <Avatar
                kind="agent"
                name={a.name}
                appearance={a.look}
                size="lg"
                framed={false}
                state="idle"
                expression={i === 1 ? "happy" : undefined}
              />
            </span>
          ))}
        </span>
        <span className="ac-hosting__trail ac-place__trail" data-lit="">
          {[0, 1, 2].map((n) => (
            <i key={n} />
          ))}
        </span>
        <span className="ac-place__subject" key={place}>
          <ComputerPortrait kind={place === "here" ? computer : "linux"} state="online" size={96} />
        </span>
      </div>
    </div>
  );
}
