import { expect, test } from "bun:test";
import { createFakeHost } from "../src/host/fake";
import { desktopEn } from "../src/i18n/keys.en";

test("the fork can copy local diagnostics without a problem report relay", async () => {
  const host = createFakeHost("app", "here");
  expect(await host.localDiagnostics()).toContain("LazyAgents");
  expect(desktopEn).not.toHaveProperty("report");
  expect(host).not.toHaveProperty("problemReportSend");
  for (const label of ["app", "cover"]) {
    const capability = await Bun.file(new URL(`../src-tauri/capabilities/${label}.json`, import.meta.url)).json();
    expect(capability.permissions.filter((p: string) => p.includes("problem-report"))).toEqual([]);
  }
});
