import { expect, test } from "bun:test";
import { runnersAhead, serverUpdate } from "../src/lib/server-release";

test("an update only when the release is newer than the server", () => {
  const latest = { version: "0.1.19", url: "https://github.com/llw2011/LazyAgents/releases/tag/v0.1.19" };
  expect(serverUpdate("0.1.18", latest)).toBe(latest);
  expect(serverUpdate("0.1.19", latest)).toBeNull();
  // Built from main, ahead of the latest release.
  expect(serverUpdate("0.1.20", latest)).toBeNull();
  expect(serverUpdate(undefined, latest)).toBeNull();
  expect(serverUpdate("0.1.18", null)).toBeNull();
});

test("computers whose runner is ahead of the server", () => {
  expect(runnersAhead([{ protocol: 95 }, { protocol: 94 }, { protocol: 12 }, {}], 94)).toBe(1);
  expect(runnersAhead([], 94)).toBe(0);
});
