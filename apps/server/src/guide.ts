import { createHash } from "node:crypto";
import { GUIDE_SCRIPT, guidePage } from "@agenteschat/ui/guide-html";
import guideSource from "../../../SELF_HOSTING.md" with { type: "text" };

/**
 * The self-hosting guide at `GUIDE_PATH` (`@agenteschat/i18n/guide`): SELF_HOSTING.md, which the build bundles with
 * the server (the native package and the image), drawn as a page. The source stays the one file, and the page holds
 * no secret: it is read before an account exists, so it needs no sign-in.
 */

// Only its own styles and its own script, by hash: nothing else loads.
const SCRIPT_HASH = createHash("sha256").update(GUIDE_SCRIPT).digest("base64");

export const GUIDE_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${SCRIPT_HASH}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  "cache-control": "public, max-age=300",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
};

let page: string | undefined;
/** The page, drawn on the first request and kept: the file doesn't change while the server runs. */
export const guideHtml = () => {
  page ??= guidePage(guideSource);
  return page;
};
