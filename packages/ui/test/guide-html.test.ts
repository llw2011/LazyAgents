import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { GUIDE_SCRIPT, guideBody, guidePage, guideTitle, headingSlug, openGuideSection } from "../src/guide-html";

const GUIDE = readFileSync(join(import.meta.dir, "../../../SELF_HOSTING.md"), "utf8");

describe("the guide as HTML", () => {
  test("headings get GitHub's ids, kept apart when they repeat", () => {
    expect(headingSlug("Install this fork")).toBe("install-this-fork");
    expect(headingSlug("Data & `optional` services!")).toBe("data--optional-services");
    const html = guideBody("# A\n\n## Same\n\n## Same");
    expect(html).toContain('<h2 id="same">Same</h2>');
    expect(html).toContain('<h2 id="same-1">Same</h2>');
    expect(guideTitle("# Self-hosting `LazyAgents`\n")).toBe("Self-hosting LazyAgents");
  });

  test("its own tags stay, so an anchor lands inside a section: anything else is escaped", () => {
    const html = guideBody(
      '<details>\n<summary id="backups"><b>Backups</b></summary>\n<a id="computers"></a>\n\nText <tailnet> and <script>x</script>\n</details>',
    );
    expect(html).toContain('<summary id="backups"><b>Backups</b></summary>');
    expect(html).toContain('<a id="computers"></a>');
    expect(html).toContain("&lt;tailnet&gt;");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  test("links go to http(s), mailto and the page's headings only; a file of the repository keeps its words", () => {
    const html = guideBody(
      "[a](https://x.y/z) [b](#data) [c](javascript:alert(1)) [d](FORK.md#x) and https://q.r/s?a=1&b=2. `*no* [e](https://x)`",
    );
    expect(html).toContain('<a href="https://x.y/z" target="_blank" rel="noopener noreferrer">a</a>');
    expect(html).toContain('<a href="#data">b</a>');
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("FORK.md#x");
    expect(html).toContain('href="https://q.r/s?a=1&amp;b=2"');
    expect(html).toContain("<code>*no* [e](https://x)</code>");
  });

  test("code blocks, tables, nested lists and quotes", () => {
    const html = guideBody(
      "```sh\necho '<b>'\n```\n\n| A | B |\n|---|---:|\n| 1 | **2** |\n\n1. one\n   - nested\n2. two\n\n> quoted",
    );
    expect(html).toContain("<pre><code>echo &#39;&lt;b&gt;&#39;</code></pre>");
    expect(html).toContain('<th style="text-align:right">B</th>');
    expect(html).toContain("<strong>2</strong>");
    expect(html).toContain("<ol><li><p>one</p>\n<ul><li><p>nested</p></li></ul></li><li><p>two</p></li></ol>");
    expect(html).toContain("<blockquote><p>quoted</p></blockquote>");
  });

  test("the whole guide: every anchor the links use is on the page, and no secret is in it", () => {
    const html = guideBody(GUIDE);
    for (const id of ["choose", "install", "reach", "updates", "data", "computers", "backups"])
      expect(html).toMatch(new RegExp(`<(a|summary) id="${id}"`));
    expect(html).not.toContain("<script");
    expect(html.match(/<details>/g)?.length).toBe(html.match(/<\/details>/g)?.length);
    expect(GUIDE).not.toMatch(
      /AKIA[0-9A-Z]{12}|sk-[A-Za-z0-9]{20}|ghp_[A-Za-z0-9]{20}|BEGIN [A-Z ]*PRIVATE KEY|xox[bp]-/,
    );
  });

  test("the page carries its script once, and a section opens around its anchor", () => {
    const page = guidePage("# T\n");
    expect(page).toContain(`<script>${GUIDE_SCRIPT}</script>`);
    expect(guidePage("# T\n", { script: false })).not.toContain("<script>");
    const opened: string[] = [];
    const inner = { open: false, parentElement: { closest: () => null } };
    const outer = { open: false, parentElement: { closest: () => null } };
    const target = {
      closest: () => ({
        ...inner,
        set open(v: boolean) {
          opened.push(`inner ${v}`);
        },
        parentElement: {
          closest: () => ({
            ...outer,
            set open(v: boolean) {
              opened.push(`outer ${v}`);
            },
            parentElement: null,
          }),
        },
      }),
      scrollIntoView: () => opened.push("scroll"),
    };
    expect(
      openGuideSection(
        { getElementById: (id) => (id === "computers" ? (target as unknown as Element) : null) },
        "computers",
      ),
    ).toBe(true);
    expect(opened).toEqual(["inner true", "outer true", "scroll"]);
    expect(openGuideSection({ getElementById: () => null }, "nope")).toBe(false);
  });
});
