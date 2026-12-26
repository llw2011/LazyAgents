import { describe, expect, test } from "bun:test";
import {
  bytesRead,
  downloadPlan,
  forward,
  megabytes,
  parsePendingSwitch,
  revisionOf,
  switchOutcome,
} from "../../src/features/updates/progress";

/** An update like 0.1.8-ota.2: a 41 MB bundle, and pictures the phone mostly has already. */
const manifest = {
  id: "next",
  launchAsset: { key: "bundle" },
  assets: [{ key: "a" }, { key: "b" }, { key: "c" }],
  extra: {
    assetBytes: { bundle: 41_000_000, a: 1_000, b: 2_000, c: 3_000 },
    expoClient: { extra: { otaRelease: { revision: "0.1.8-ota.2" } } },
  },
};
const local = { a: "file:///a.png", b: "file:///b.png" };

describe("Check for updates, in bytes", () => {
  test("only what the phone hasn't got is fetched, smallest first", () => {
    expect(downloadPlan(manifest, local)).toEqual({
      count: 4,
      present: 2,
      fetched: [3_000, 41_000_000],
      bytes: 41_003_000,
    });
    expect(downloadPlan({ ...manifest, extra: {} }, local)).toBeNull();
  });

  test("the native mean reads as the bytes read: two pictures already there are not half the download", () => {
    const plan = downloadPlan(manifest, local);
    // Native: (1 + 1 + 0 + 0) / 4 = 50% before a byte arrives.
    expect(bytesRead(0.5, plan).fraction).toBe(0);
    // The small picture done, the bundle half read: (1 + 1 + 1 + 0.5) / 4.
    const half = bytesRead(3.5 / 4, plan);
    expect(half.done).toBe(3_000 + 20_500_000);
    expect(Math.round(half.fraction * 100)).toBe(50);
    expect(bytesRead(1, plan).fraction).toBe(1);
    // Without sizes, the native mean as it is.
    expect(bytesRead(0.3, null).fraction).toBe(0.3);
  });

  test("the progress shown never goes back, and sizes read in megabytes", () => {
    expect(forward(0.4, 0.2)).toBe(0.4);
    expect(forward(0.4, 0.6)).toBe(0.6);
    expect(megabytes(41_160_340)).toBe("41.2");
    expect(revisionOf(manifest)).toBe("0.1.8-ota.2");
  });

  test("a switch says on the next launch whether it took, or went back", () => {
    const at = 1_000_000;
    const pending = { from: "old", to: "next", revision: "0.1.8-ota.2", at };
    expect(switchOutcome(pending, "next", false, at + 5_000)).toEqual({ kind: "switched", revision: "0.1.8-ota.2" });
    expect(switchOutcome(pending, "old", false, at + 5_000)).toEqual({ kind: "rolledBack", revision: "0.1.8-ota.2" });
    expect(switchOutcome(pending, "next", true, at + 5_000)?.kind).toBe("rolledBack");
    expect(switchOutcome(pending, "old", false, at + 2 * 86_400_000)).toBeNull();
    expect(switchOutcome(null, "next", false)).toBeNull();
    expect(parsePendingSwitch(JSON.stringify(pending))).toEqual(pending);
    expect(parsePendingSwitch("{nope")).toBeNull();
  });
});
