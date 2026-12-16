import { expect, test } from "bun:test";
import { chromeLaunchArgs } from "../../runner/browser";

test("on Windows Chrome stays the process the runner started (no unelevated restart through Explorer)", () => {
  expect(chromeLaunchArgs("158.0.8127.108", "C:\\p", "win32", null)).toContain("--do-not-de-elevate");
  expect(chromeLaunchArgs("158.0.8127.108", "/p", "linux", null)).not.toContain("--do-not-de-elevate");
  expect(chromeLaunchArgs("158.0.8127.108", "/p", "darwin", null)).not.toContain("--do-not-de-elevate");
});
