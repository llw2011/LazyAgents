import { GUIDE_CSS, guideBody, openGuideSection } from "@agenteschat/ui/guide-html";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { useHost } from "../../app";

/** The elements of `root` by id, as `openGuideSection` asks: the guide opens its sections inside its own box. */
const within = (root: ParentNode) => ({
  getElementById: (id: string) => root.querySelector(`[id="${id.replace(/["\\]/g, "")}"]`),
});

/**
 * The installation guide, SELF_HOSTING.md, shown in the app's own window. It travels with the app: before a server
 * exists nothing serves it, and the repository it came from is private. The file is read on the first look (a chunk of
 * its own), and drawn as the servers' `/docs/self-hosting` page draws it (`guideBody`), so its sections open from
 * their anchors here too. A link out opens in the browser.
 */
export function Guide({ section }: { section?: string }) {
  const host = useHost();
  const box = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void import("../../../../../SELF_HOSTING.md?raw")
      .then((file) => live && setHtml(guideBody(file.default)))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (html && section && box.current) openGuideSection(within(box.current), section);
  }, [html, section]);
  const follow = (e: MouseEvent<HTMLDivElement>) => {
    const link = (e.target as Element).closest("a");
    const href = link?.getAttribute("href");
    if (!link || !href) return;
    e.preventDefault();
    if (href.startsWith("#")) openGuideSection(within(e.currentTarget), decodeURIComponent(href.slice(1)));
    else void host.openExternal(href).catch(() => {});
  };
  if (html === null) return null;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: links inside the guide's own text are the controls; this only routes their clicks
    // biome-ignore lint/a11y/useKeyWithClickEvents: a link's Enter is a click, which arrives here as well
    <div ref={box} className="dk-guide" onClick={follow}>
      <style>{GUIDE_CSS}</style>
      {/* The guide's HTML is made by `guideBody`, which escapes all of the file's text and keeps no tag but its own. */}
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: see above */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
