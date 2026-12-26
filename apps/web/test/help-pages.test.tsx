import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { setupDom } from "@agenteschat/ui/testing/dom";

setupDom();

import type { ForkChanges } from "@agenteschat/client/lib/local-help";
import { helpDocument } from "@agenteschat/i18n/help";
import { act, cleanup, fireEvent, within } from "@testing-library/react";
import { openHelp } from "@/lib/help-dialog";
import { ForkPartPage, WhatsNewPage } from "@/pages/HelpPages";
import { createFakeApi, ORG_ID, seedState } from "./fake-api";
import { renderApp, renderPage, screen, settle } from "./render";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const words = (en: string, zh = `${en} (zh)`) => ({ en, zh });
const commit = (sha: string, reason: string, plan: "merge" | "never" | "apk", release: string | null) => ({
  sha,
  date: "2026-12-20",
  subject: `feat: ${sha}`,
  reason,
  plan,
  why: words(`why ${reason}`),
  release,
});
/** Two reasons of one plan and one of another, so the groups show plan by plan. */
const CHANGES: ForkChanges = {
  head: "abc",
  releases: [
    {
      version: null,
      date: "2026-12-26",
      changes: [{ date: "2026-12-26", kind: "feat", scope: "web", text: "Help in the app" }],
    },
    {
      version: "0.0.1-beta.1",
      date: "2026-12-20",
      changes: [{ date: "2026-12-20", kind: "fix", text: "An older fix" }],
    },
  ],
  fork: {
    upstream: "agentes-chat/agentes",
    synced: { sha: "1111111111", label: "upstream 1", date: "2026-12-01" },
    checked: { sha: "2222222222", date: "2026-12-25" },
    labels: Object.fromEntries(
      [
        "section",
        "differences",
        "dropped",
        "notMerged",
        "synced",
        "checked",
        "notMergedNote",
        "released",
        "unreleased",
      ].map((k) => [k, words(`label ${k}`)]),
    ) as ForkChanges["fork"]["labels"],
    differences: [],
    dropped: [],
    plans: {
      merge: words("Merge"),
      change: words("Change"),
      apk: words("Needs an APK"),
      never: words("Never"),
      review: words("Not reviewed yet"),
    },
    notMerged: [
      commit("aaaaaaaaaa", "r-merge", "merge", "0.9.0"),
      commit("bbbbbbbbbb", "r-never", "never", null),
      commit("cccccccccc", "r-apk", "apk", "0.9.1"),
    ],
  },
};

const signedOut = () => createFakeApi(seedState({ me: null }));

/** The Help menu's item `name`, chosen from the keyboard. */
async function chooseHelp(name: string) {
  const help = screen().getByRole("button", { name: "Ajuda" });
  help.focus();
  await act(async () => {
    fireEvent.keyDown(help, { key: "Enter" });
    fireEvent.keyUp(help, { key: "Enter" });
  });
  await settle(2);
  const item = screen().getByRole("menuitem", { name });
  item.focus();
  await act(async () => {
    fireEvent.keyDown(item, { key: "Enter" });
    fireEvent.keyUp(item, { key: "Enter" });
  });
  await settle(6);
}
const here = `/org/${ORG_ID}/home`;
const closeDialog = async () => {
  await act(async () => fireEvent.click(within(screen().getByRole("dialog")).getByRole("button", { name: "Fechar" })));
  await settle(6);
};

describe("the Help menu opens the Help dialog over the page", () => {
  test("Help center and What's new open a dialog, never a site and never another page; closing leaves the page as it was", async () => {
    const open = spyOn(window, "open").mockImplementation(() => null);
    try {
      for (const name of ["Central de ajuda", "Novidades"]) {
        const { router } = await renderApp(`/org/${ORG_ID}`, { api: createFakeApi(seedState()) });
        await settle(6);
        const page = screen().getByRole("main");
        await chooseHelp(name);
        expect(router.state.location.pathname).toBe(here);
        expect(screen().getByRole("dialog", { name })).toBeTruthy();
        expect(page.isConnected).toBe(true);
        await closeDialog();
        expect(screen().queryByRole("dialog")).toBeNull();
        expect(router.state.location.pathname).toBe(here);
        expect(page.isConnected).toBe(true);
        cleanup();
      }
      expect(open).not.toHaveBeenCalled();
    } finally {
      open.mockRestore();
    }
  });

  test("a page opens inside the dialog, a link to another page moves within it, and Back returns to the list", async () => {
    const { router } = await renderApp(`/org/${ORG_ID}`, { api: createFakeApi(seedState()) });
    await settle(6);
    await chooseHelp("Central de ajuda");
    const dialog = () => screen().getByRole("dialog");
    expect(within(dialog()).queryByRole("button", { name: "Voltar" })).toBeNull();
    const memory = helpDocument("memory", "pt-BR");
    await act(async () => fireEvent.click(within(dialog()).getByRole("link", { name: new RegExp(memory.title) })));
    await settle(2);
    expect(screen().getByRole("dialog", { name: memory.title })).toBeTruthy();
    expect(router.state.location.pathname).toBe(here);
    // A link to another page of the Help center stays in the dialog.
    const inner = [...dialog().querySelectorAll<HTMLAnchorElement>(".help__doc a")].find((a) =>
      /^\/help\/[^/]+$/.test(a.getAttribute("href")?.split("#")[0] ?? ""),
    );
    if (inner) {
      const slug = inner.getAttribute("href")?.split("#")[0]?.slice("/help/".length) ?? "";
      await act(async () => fireEvent.click(inner));
      await settle(2);
      expect(screen().getByRole("dialog", { name: helpDocument(slug as "memory", "pt-BR").title })).toBeTruthy();
      expect(router.state.location.pathname).toBe(here);
    }
    await act(async () => fireEvent.click(within(dialog()).getByRole("button", { name: "Voltar" })));
    await settle(2);
    expect(screen().getByRole("dialog", { name: "Central de ajuda" })).toBeTruthy();
    expect(within(dialog()).queryByRole("button", { name: "Voltar" })).toBeNull();
  });

  test("a part of Fork from upstream opens inside What's new, with Back", async () => {
    const { router } = await renderApp(`/org/${ORG_ID}`, { api: createFakeApi(seedState()) });
    await settle(6);
    await chooseHelp("Novidades");
    const dialog = () => screen().getByRole("dialog");
    const part = dialog().querySelector<HTMLAnchorElement>('a[href="/whats-new/not-merged"]');
    expect(part).toBeTruthy();
    await act(async () => fireEvent.click(part as HTMLAnchorElement));
    await settle(2);
    expect(dialog().getAttribute("aria-labelledby")).toBeTruthy();
    expect(screen().queryByRole("dialog", { name: "Novidades" })).toBeNull();
    expect(router.state.location.pathname).toBe(here);
    await act(async () => fireEvent.click(within(dialog()).getByRole("button", { name: "Voltar" })));
    await settle(2);
    expect(screen().getByRole("dialog", { name: "Novidades" })).toBeTruthy();
  });

  test("Esc closes it and the page stays; a help link opens the dialog at its page", async () => {
    const { router } = await renderApp(`/org/${ORG_ID}`, { api: createFakeApi(seedState()) });
    await settle(6);
    const memory = helpDocument("memory", "pt-BR");
    await act(async () => openHelp({ kind: "doc", slug: "memory" }));
    await settle(4);
    expect(screen().getByRole("dialog", { name: memory.title })).toBeTruthy();
    await act(async () => fireEvent.keyDown(screen().getByRole("dialog"), { key: "Escape" }));
    await settle(6);
    expect(screen().queryByRole("dialog")).toBeNull();
    expect(router.state.location.pathname).toBe(here);
  });
});

describe("the standalone pages", () => {
  test("have a Back: the page before in the app, else the app's home", async () => {
    const { router } = await renderApp(`/org/${ORG_ID}`, { api: createFakeApi(seedState()) });
    await settle(6);
    await act(async () => router.navigate({ to: "/help" }));
    await settle(4);
    await act(async () => fireEvent.click(screen().getByRole("button", { name: "Voltar" })));
    await settle(6);
    expect(router.state.location.pathname).toBe(here);
    cleanup();
    const out = await renderApp("/help/memory", { api: signedOut() });
    await act(async () => fireEvent.click(screen().getByRole("button", { name: "Voltar" })));
    await settle(6);
    expect(out.router.state.location.pathname).not.toBe("/help/memory");
  });
});

describe("the Help center", () => {
  test("lists the pages, each one's own page, signed out", async () => {
    await renderApp("/help", { api: signedOut() });
    const memory = helpDocument("memory", "pt-BR");
    expect(
      screen()
        .getByRole("link", { name: new RegExp(memory.title) })
        .getAttribute("href"),
    ).toBe("/help/memory");
  });

  test("a page renders its sections, and a link to another page stays in the app", async () => {
    await renderApp("/help/memory", { api: signedOut() });
    const doc = helpDocument("memory", "pt-BR");
    expect(screen().getByRole("heading", { level: 1, name: doc.title })).toBeTruthy();
    expect(screen().getAllByRole("heading", { level: 2 }).length).toBe(doc.sections.length);
    for (const a of document.querySelectorAll<HTMLAnchorElement>(".help__doc a")) {
      const href = a.getAttribute("href") ?? "";
      expect(href).not.toContain("agentes.chat");
      if (href.startsWith("https://")) expect(a.getAttribute("rel")).toContain("noopener");
    }
  });

  test("a page that doesn't exist is not found", async () => {
    await renderApp("/help/nope", { api: signedOut() });
    expect(screen().queryByRole("heading", { level: 2 })).toBeNull();
    expect(document.querySelector(".help__doc")).toBeNull();
  });
});

describe("What's new", () => {
  test("releases come in the file's order, each change with its kind, scope and date", async () => {
    await renderPage(<WhatsNewPage changes={CHANGES} />, { api: signedOut() });
    const headings = screen()
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(headings.slice(-2)).toEqual(["main · 2026-12-26", "0.0.1-beta.1 · 2026-12-20"]);
    expect(screen().getByText("feat · web · 2026-12-26")).toBeTruthy();
    expect(
      screen()
        .getByRole("link", { name: /label notMerged/ })
        .getAttribute("href"),
    ).toBe("/whats-new/not-merged");
  });

  test("the commits not merged come grouped by plan, each with its sha, date and upstream release", async () => {
    await renderPage(<ForkPartPage part="not-merged" changes={CHANGES} />, { api: signedOut() });
    const groups = screen()
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    // PLAN_ORDER: apk, never, then merge last.
    expect(groups).toEqual(["Needs an APK · 1", "Never · 1", "Merge · 1"]);
    expect(screen().getByText("why r-apk")).toBeTruthy();
    expect(screen().getByText("cccccccccc · 2026-12-20 · label released 0.9.1")).toBeTruthy();
    expect(screen().getByText("bbbbbbbbbb · 2026-12-20 · label unreleased")).toBeTruthy();
  });

  test("a part that doesn't exist is not found", async () => {
    await renderApp("/whats-new/nope", { api: signedOut() });
    expect(document.querySelector(".help__group")).toBeNull();
    expect(screen().queryByRole("heading", { level: 2 })).toBeNull();
  });
});
