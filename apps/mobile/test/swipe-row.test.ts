import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");
const swipeable = (path: string) =>
  readFileSync(
    require.resolve(`react-native-gesture-handler/${path}`, { paths: [join(import.meta.dir, "..")] }),
    "utf8",
  );

describe("a list's scroll is never a row's swipe", () => {
  test("a row takes the finger only when it moved sideways before it moved up or down", () => {
    const row = read("src/ui/SwipeRow.tsx");
    expect(row).toContain("dragOffsetFromLeft={SIDEWAYS}");
    expect(row).toContain("dragOffsetFromRight={-SIDEWAYS}");
    expect(row).toContain("failOffsetY={[-UPDOWN, UPDOWN]}");
    const sideways = Number(/const SIDEWAYS = (\d+);/.exec(row)?.[1]);
    const updown = Number(/const UPDOWN = (\d+);/.exec(row)?.[1]);
    expect(updown).toBeLessThan(sideways);
  });

  test("the patched Swipeable hands failOffsetY to its pan (patches/react-native-gesture-handler@3.3.0.patch)", () => {
    expect(swipeable("src/components/ReanimatedSwipeable/ReanimatedSwipeable.tsx")).toContain(
      "...(failOffsetY !== undefined ? { failOffsetY } : {}),",
    );
    expect(swipeable("lib/module/components/ReanimatedSwipeable/ReanimatedSwipeable.js")).toContain(
      "...(failOffsetY !== undefined ? { failOffsetY } : {}),",
    );
  });
});
