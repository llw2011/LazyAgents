import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

test.each([
  ["off-before-start", "turning off cancels an already queued opt-in"],
  ["off-during-token", "turning off while the native token arrives wins over registration"],
  ["off-during-upload", "a late token upload is removed and cannot turn notifications back on"],
  ["on-after-off", "a later explicit opt-in still registers after removal finishes"],
  ["leave-one-server", "leaving one server removes the newly rotated token only there"],
  ["sign-out-last", "signing out waits for the active registration, removes it, and preserves the opt-out choice"],
  ["failed-upload", "a failed registration does not hold removal or the next explicit opt-in"],
])("push lifecycle %s: %s", async (scenario) => {
  const child = Bun.spawn(
    [
      process.execPath,
      "--no-env-file",
      fileURLToPath(new URL("./fixtures/push-lifecycle.ts", import.meta.url)),
      scenario,
    ],
    { cwd: fileURLToPath(new URL("..", import.meta.url)), stdout: "pipe", stderr: "pipe" },
  );
  const [exitCode, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  expect({ exitCode, stderr }).toEqual({ exitCode: 0, stderr: "" });
  expect(stdout.trim()).toBe("push lifecycle passed");
});
