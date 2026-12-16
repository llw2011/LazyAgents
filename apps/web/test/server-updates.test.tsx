import { afterEach, expect, test } from "bun:test";
import { setupDom } from "@agenteschat/ui/testing/dom";

setupDom();

import { act, cleanup, fireEvent, within } from "@testing-library/react";
import { ServerUpdatesCard } from "@/components/ServerUpdates";
import { createFakeApi, seedState } from "./fake-api";
import { renderPage, screen } from "./render";

afterEach(() => cleanup());

const updates = {
  current: "0.0.1-beta.4",
  blocked: null,
  releases: [
    { version: "0.0.1-beta.5", publishedAt: "2026-11-21T08:00:00Z", prerelease: true },
    { version: "0.0.1-beta.4", publishedAt: "2026-11-20T08:00:00Z", prerelease: true },
  ],
  updating: false,
  log: [],
};

test("only the installation's owner sees it (the API answers null to everyone else)", async () => {
  await renderPage(<ServerUpdatesCard />, { api: createFakeApi(seedState()) });
  expect(screen().queryByText(/0\.0\.1-beta/)).toBeNull();
});

test("the owner picks a release, confirms, and the server starts installing it; the running one can't be picked", async () => {
  const state = { ...seedState(), serverUpdates: updates };
  const api = createFakeApi(state);
  await renderPage(<ServerUpdatesCard />, { api });
  const buttons = await screen().findAllByRole("button", { name: /^(Install|Instalar)$/ });
  expect(buttons).toHaveLength(2);
  expect((buttons[1] as HTMLButtonElement).disabled).toBe(true);
  await act(async () => fireEvent.click(buttons[0] as HTMLElement));
  const dialog = await screen().findByRole("dialog");
  expect(dialog.textContent).toContain("0.0.1-beta.5");
  const confirm = [...dialog.querySelectorAll("button")].find((b) => /^(Install|Instalar)$/.test(b.textContent ?? ""));
  await act(async () => fireEvent.click(confirm as HTMLElement));
  expect(state.serverUpdates.updating).toBe(true);
});

test("a failed install is explained in the reader's language", async () => {
  const api = createFakeApi({ ...seedState(), serverUpdates: updates });
  api.system.startServerUpdate = async () => {
    throw new Error("internal updater diagnostic");
  };
  await renderPage(<ServerUpdatesCard />, { api });
  const [available] = await screen().findAllByRole("button", { name: "Instalar" });
  await act(async () => fireEvent.click(available as HTMLElement));
  const dialog = await screen().findByRole("dialog");
  await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Instalar" })));
  expect(await screen().findByText("A atualização não começou: Algo deu errado. Tente de novo.")).toBeTruthy();
  expect(document.body.textContent).not.toContain("internal updater diagnostic");
});

test("a server that can't update itself says why and offers nothing to install", async () => {
  const api = createFakeApi({ ...seedState(), serverUpdates: { ...updates, blocked: "no_token" as const } });
  await renderPage(<ServerUpdatesCard />, { api });
  await screen().findByText(/ota-token/);
  for (const b of screen().getAllByRole("button", { name: /^(Install|Instalar)$/ }))
    expect((b as HTMLButtonElement).disabled).toBe(true);
});
