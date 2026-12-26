import { Button, Dialog, DialogBody } from "@agenteschat/ui";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { closeHelp, type HelpPlace, helpOpen, onHelpOpen, placeBack, placeHref } from "@/lib/help-dialog";
import { HelpGoTo, HelpPlaceBody, usePlaceTitle } from "@/pages/HelpPages";

function HelpDialog({ first }: { first: HelpPlace }) {
  const { t } = useTranslation();
  const [place, setPlace] = useState(first);
  const back = placeBack(place);
  const title = usePlaceTitle(place);
  const at = placeHref(place);
  const section = place.kind === "doc" ? place.section : undefined;
  // A link to a section of a page lands on it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `at` names the place, so the same section of another page lands too
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView?.({ block: "start" });
  }, [at, section]);
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && closeHelp()}
      title={title}
      closeLabel={t("common.close")}
      size="lg"
      actions={
        back && (
          <Button variant="ghost" size="sm" onClick={() => setPlace(back)}>
            {t("common.back")}
          </Button>
        )
      }
    >
      <HelpGoTo value={setPlace}>
        {/* Keyed by the place: a page opens at its top. */}
        <DialogBody key={at}>
          <HelpPlaceBody place={place} />
        </DialogBody>
      </HelpGoTo>
    </Dialog>
  );
}

/**
 * The Help center and What's new, over the page the person is on (`openHelp`): the Help menu, the help links and the
 * desktop app's menu bar open it. Back goes up a level inside it; closing leaves the page under it as it was.
 */
export function HelpDialogHost() {
  const open = useSyncExternalStore(onHelpOpen, helpOpen, () => null);
  // A page that opens it from a route that goes away (signing out) leaves no dialog behind.
  useEffect(() => closeHelp, []);
  if (!open) return null;
  return <HelpDialog key={open.n} first={open.place} />;
}
