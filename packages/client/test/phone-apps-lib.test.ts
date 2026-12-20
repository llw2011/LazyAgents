import { expect, test } from "bun:test";
import { phoneStores } from "../src/lib/phone-apps";

test("Google Play is the one store offered, and no TestFlight beta of agentes.chat's", () => {
  const stores = phoneStores();
  expect(stores.map((s) => s.id)).toEqual(["googlePlay"]);
  expect(stores.some((s) => s.href.includes("testflight"))).toBe(false);
});
