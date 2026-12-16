import { dark, light, type ThemeColors } from "@agenteschat/tokens";
import { tableAt } from "./markdown";

/**
 * SELF_HOSTING.md as HTML: the server's `/docs/self-hosting` page and the desktop app's own copy of the guide, from
 * the one file. The file is GitHub Markdown with a few raw tags (`<details>`, `<summary>`, `<a id>`): those, and
 * nothing else of HTML, are kept, so each section opens from its `#anchor`. Everything else is escaped, and a link
 * goes only to http(s), mailto or a heading of the page, so the result is safe to put in a page as it is.
 */

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] ?? ch);

/** A heading's id as GitHub makes it: lower case, punctuation gone, each space a hyphen. */
export const headingSlug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s/g, "-");

const SAFE_LINK = /^(https?:\/\/|mailto:|#)/;
const SPAN = new RegExp(
  [
    String.raw`\[([^\]]+)\]\(([^)\s]+)\)`, // [text](href)
    String.raw`\*\*(.+?)\*\*`, // **bold**
    String.raw`(?<![\w*])\*(?!\s)([^*]+?)(?<!\s)\*(?![\w*])`, // *italic*
    String.raw`&lt;(https?:\/\/[^\s&]+)&gt;`, // <https://…>
    String.raw`(https?:\/\/(?:&amp;|[^\s<>&()\].,;:!?]|[.,;:!?](?=[^\s<>()\]])|\([^\s<>()]*\))+)`, // a bare address
  ].join("|"),
  "g",
);

const anchor = (href: string, inner: string) =>
  `<a href="${href}"${href.startsWith("#") ? "" : ' target="_blank" rel="noopener noreferrer"'}>${inner}</a>`;

/** Bold, italic and links of already escaped text; `links` is off inside a link, which can't hold another. */
function spans(text: string, links: boolean): string {
  return text.replace(
    SPAN,
    (all, label?: string, href?: string, bold?: string, em?: string, auto?: string, bare?: string) => {
      if (href !== undefined && label !== undefined)
        // A link to a file of the repository (FORK.md, an ADR) has no page here: its words stay.
        return links && SAFE_LINK.test(href) ? anchor(href, spans(label, false)) : spans(label, links);
      if (bold !== undefined) return `<strong>${spans(bold, links)}</strong>`;
      if (em !== undefined) return `<em>${spans(em, links)}</em>`;
      const url = auto ?? bare;
      if (url === undefined) return all;
      return links ? anchor(url, url) : url;
    },
  );
}

/** One line of text: code spans first (what's inside them is never read as Markdown), then the rest. */
function inline(source: string): string {
  const codes: string[] = [];
  const held = source.replace(/`([^`]+)`/g, (_, code: string) => {
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `\uE000${codes.length - 1}\uE000`;
  });
  return spans(escapeHtml(held), true).replace(/\uE000(\d+)\uE000/g, (_, n: string) => codes[Number(n)] ?? "");
}

const plain = (source: string) =>
  source
    .replace(/\[([^\]]+)\]\([^)\s]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .trim();

const FENCE = /^(\s*)(`{3,}|~{3,})\s*([\w+-]*)/;
const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*$/;
const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/;
const DETAILS_OPEN = /^\s*<details>\s*$/;
const DETAILS_CLOSE = /^\s*<\/details>\s*$/;
const SUMMARY = /^\s*<summary(?: id="([\w-]+)")?>\s*<b>(.*)<\/b>\s*<\/summary>\s*$/;
const ANCHOR = /^\s*<a id="([\w-]+)"><\/a>\s*$/;

const indentOf = (line: string) => (/^ */.exec(line) as RegExpExecArray)[0].length;
const startsBlock = (lines: readonly string[], i: number) => {
  const line = lines[i] as string;
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    LIST_ITEM.test(line) ||
    RULE.test(line) ||
    /^\s*>/.test(line) ||
    DETAILS_OPEN.test(line) ||
    DETAILS_CLOSE.test(line) ||
    SUMMARY.test(line) ||
    ANCHOR.test(line) ||
    tableAt(lines, i) !== null
  );
};

function renderBlocks(lines: readonly string[], used: Map<string, number>): string {
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] as string;
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const [, indent = "", mark = "```"] = fence;
      const code: string[] = [];
      for (i++; i < lines.length && !new RegExp(`^\\s*${mark[0]}{${mark.length},}\\s*$`).test(lines[i] as string); i++)
        code.push((lines[i] as string).slice(Math.min(indent.length, indentOf(lines[i] as string))));
      i++;
      out.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }
    if (DETAILS_OPEN.test(line)) out.push("<details>");
    else if (DETAILS_CLOSE.test(line)) out.push("</details>");
    else if (SUMMARY.test(line)) {
      const [, id, label = ""] = SUMMARY.exec(line) as RegExpExecArray;
      out.push(`<summary${id ? ` id="${id}"` : ""}><b>${inline(label)}</b></summary>`);
    } else if (ANCHOR.test(line)) out.push(`<a id="${(ANCHOR.exec(line) as RegExpExecArray)[1]}"></a>`);
    else {
      const heading = HEADING.exec(line);
      if (heading) {
        const level = (heading[1] as string).length;
        const base = headingSlug(plain(heading[2] as string));
        const seen = used.get(base) ?? 0;
        used.set(base, seen + 1);
        out.push(`<h${level} id="${seen ? `${base}-${seen}` : base}">${inline(heading[2] as string)}</h${level}>`);
      } else if (RULE.test(line) && !LIST_ITEM.test(line)) out.push("<hr>");
      else if (tableAt(lines, i)) {
        const { table, next } = tableAt(lines, i) as NonNullable<ReturnType<typeof tableAt>>;
        const cell = (tag: string, text: string, c: number) =>
          `<${tag}${table.align[c] && table.align[c] !== "left" ? ` style="text-align:${table.align[c]}"` : ""}>${inline(text)}</${tag}>`;
        out.push(
          `<div class="table"><table><thead><tr>${table.header.map((h, c) => cell("th", h, c)).join("")}</tr></thead><tbody>${table.rows
            .map((r) => `<tr>${r.map((t, c) => cell("td", t, c)).join("")}</tr>`)
            .join("")}</tbody></table></div>`,
        );
        i = next;
        continue;
      } else if (/^\s*>/.test(line)) {
        const quote: string[] = [];
        for (; i < lines.length && /^\s*>/.test(lines[i] as string); i++)
          quote.push((lines[i] as string).replace(/^\s*> ?/, ""));
        out.push(`<blockquote>${renderBlocks(quote, used)}</blockquote>`);
        continue;
      } else if (LIST_ITEM.test(line)) {
        i = list(lines, i, used, out);
        continue;
      } else {
        // One text, so bold and links that run over a line's end stay whole; a hard break is marked, then drawn.
        let text = line.trim();
        let hard = /( {2,}|\\)$/.test(line);
        for (i++; i < lines.length && (lines[i] as string).trim() && !startsBlock(lines, i); i++) {
          const next = lines[i] as string;
          text = `${text.replace(/\\$/, "")}${hard ? "\uE001" : " "}${next.trim()}`;
          hard = /( {2,}|\\)$/.test(next);
        }
        out.push(`<p>${inline(text.replace(/\\$/, "")).replaceAll("\uE001", "<br>")}</p>`);
        continue;
      }
    }
    i++;
  }
  return out.join("\n");
}

/** A list starting at `lines[start]`: its items (their own blocks, nested lists included) and the line after it. */
function list(lines: readonly string[], start: number, used: Map<string, number>, out: string[]): number {
  const first = LIST_ITEM.exec(lines[start] as string) as RegExpExecArray;
  const base = (first[1] as string).length;
  const ordered = /\d/.test(first[2] as string);
  const items: string[][] = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i] as string;
    const item = LIST_ITEM.exec(line);
    if (item && (item[1] as string).length === base && /\d/.test(item[2] as string) === ordered) {
      const width = line.length - (item[3] as string).length;
      items.push([(item[3] as string) || ""]);
      const body = items[items.length - 1] as string[];
      for (i++; i < lines.length; i++) {
        const next = lines[i] as string;
        if (!next.trim()) {
          // Blank lines belong to the item when more of it follows, indented.
          let j = i;
          while (j < lines.length && !(lines[j] as string).trim()) j++;
          if (j < lines.length && indentOf(lines[j] as string) > base) {
            body.push("");
            continue;
          }
          break;
        }
        if (indentOf(next) <= base) break;
        body.push(next.slice(Math.min(width, indentOf(next))));
      }
      continue;
    }
    if (!line.trim()) {
      let j = i;
      while (j < lines.length && !(lines[j] as string).trim()) j++;
      const after = LIST_ITEM.exec(lines[j] ?? "");
      if (after && (after[1] as string).length === base && /\d/.test(after[2] as string) === ordered) {
        i = j;
        continue;
      }
    }
    break;
  }
  const number = Number(/\d+/.exec(first[2] as string)?.[0]);
  const tag = ordered ? `ol${number > 1 ? ` start="${number}"` : ""}` : "ul";
  out.push(
    `<${tag}>${items.map((body) => `<li>${renderBlocks(body, used)}</li>`).join("")}</${ordered ? "ol" : "ul"}>`,
  );
  return i;
}

/** The guide's content as HTML (an `<article class="guide">`), one `<h1>` first. */
export function guideBody(markdown: string): string {
  const lines = markdown
    .replace(/^\uFEFF/, "")
    .replaceAll("\r\n", "\n")
    .split("\n");
  return `<article class="guide">${renderBlocks(lines, new Map())}</article>`;
}

/** The text of the guide's first heading. */
export const guideTitle = (markdown: string) => plain(/^#\s+(.*)$/m.exec(markdown)?.[1] ?? "LazyAgents");

/**
 * Opens the sections (`<details>`) around the element with `id`, then scrolls to it: an anchor of the guide is
 * usually inside a closed section. It is also the page's script (`GUIDE_SCRIPT`), so it holds nothing from outside.
 */
export function openGuideSection(root: { getElementById(id: string): unknown }, id: string): boolean {
  // The page's DOM, by shape: this file also loads on the server, which has no DOM types.
  type Section = { open: boolean; parentElement: { closest(selector: string): Section | null } | null };
  const target = (id ? root.getElementById(id) : null) as
    | (Section & { closest(selector: string): Section | null; scrollIntoView(): void })
    | null;
  if (!target) return false;
  for (let d = target.closest("details"); d; d = d.parentElement ? d.parentElement.closest("details") : null)
    d.open = true;
  target.scrollIntoView();
  return true;
}

/** The page's one script: a section opens from the address's `#anchor`, at load and when the anchor changes. */
export const GUIDE_SCRIPT = `(function(){var open=${openGuideSection.toString()};function go(){open(document,decodeURIComponent(location.hash.slice(1)))}addEventListener("hashchange",go);go()})();`;

const vars = (t: ThemeColors) =>
  `--g-bg:${t.bg};--g-raised:${t.raised};--g-ink:${t.ink};--g-muted:${t.muted};--g-line:${t.line};--g-link:${t.agent}`;

/** The guide's look, for its own page and for the app's: everything under `.guide`. */
export const GUIDE_CSS = `.guide{${vars(light)};color:var(--g-ink);font:15px/1.6 Onest,"Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere}
@media (prefers-color-scheme:dark){.guide{${vars(dark)}}}
.guide h1{font-size:28px;line-height:1.2;letter-spacing:-.03em;margin:0 0 16px}
.guide h2{font-size:21px;margin:32px 0 8px;letter-spacing:-.02em}
.guide h3{font-size:17px;margin:24px 0 6px}
.guide h4,.guide h5,.guide h6{font-size:15px;margin:18px 0 4px}
.guide p,.guide ul,.guide ol,.guide pre,.guide blockquote,.guide .table{margin:0 0 12px}
.guide ul,.guide ol{padding-left:24px}
.guide li>p{margin:0 0 4px}
.guide a{color:var(--g-link)}
.guide code{font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--g-raised);border:1px solid var(--g-line);border-radius:5px;padding:1px 4px;overflow-wrap:anywhere}
.guide pre{background:var(--g-raised);border:1px solid var(--g-line);border-radius:10px;padding:12px 14px;overflow-x:auto}
.guide pre code{background:none;border:0;padding:0;overflow-wrap:normal;white-space:pre}
.guide blockquote{border-left:3px solid var(--g-line);padding-left:12px;color:var(--g-muted)}
.guide hr{border:0;border-top:1px solid var(--g-line);margin:24px 0}
.guide .table{overflow-x:auto}
.guide table{border-collapse:collapse;font-size:14px}
.guide th,.guide td{border:1px solid var(--g-line);padding:6px 10px;text-align:left;vertical-align:top}
.guide th{background:var(--g-raised)}
.guide details{border:1px solid var(--g-line);border-radius:12px;padding:0 14px;margin:0 0 10px;background:var(--g-bg)}
.guide details[open]{padding-bottom:6px}
.guide summary{cursor:pointer;padding:10px 0;font-size:16px}
.guide details details{margin-top:8px}
.guide :target{scroll-margin-top:16px}`;

/** The guide as a page of its own. `script` off for a page that may not run one. */
export function guidePage(markdown: string, options: { script?: boolean } = {}): string {
  const title = `${guideTitle(markdown)} · LazyAgents`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)}</title>
<style>body{margin:0;background:${light.bg}}@media (prefers-color-scheme:dark){body{background:${dark.bg}}}main{max-width:840px;margin:0 auto;padding:32px 16px 96px}${GUIDE_CSS}</style>
</head>
<body>
<main>
${guideBody(markdown)}
</main>${options.script === false ? "" : `\n<script>${GUIDE_SCRIPT}</script>`}
</body>
</html>
`;
}
