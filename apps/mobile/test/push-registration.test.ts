import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  createPushRegistrationCheck,
  keptRegistration,
  type PushPermission,
  REREGISTER_MS,
  registrationDue,
  registrationKey,
  waitForPushToken,
} from "../src/lib/push-registration";

const allowed = { permission: "granted" as const, turnedOff: false };
const unchanged = () => {};

describe("waiting for a native push token", () => {
  test("a stalled native request times out and its late answer does not change the result", async () => {
    const native = Promise.withResolvers<string | null>();
    const result = await waitForPushToken(native.promise, 5);
    expect(result).toBeNull();
    native.resolve("late-token");
    expect(result).toBeNull();
    expect(await waitForPushToken(Promise.resolve("next-token"), 1000)).toBe("next-token");
  });

  test("a native rejection or missing token is a registration failure, not an unhandled error", async () => {
    expect(await waitForPushToken(Promise.reject(new Error("service unavailable")), 1000)).toBeNull();
    expect(await waitForPushToken(Promise.resolve(null), 1000)).toBeNull();
    const native = Promise.withResolvers<string | null>();
    expect(await waitForPushToken(native.promise, 5)).toBeNull();
    native.reject(new Error("native request failed after timeout"));
    await Promise.resolve();
  });
});

describe("push registration on returning to the app", () => {
  test("retries after an offline failure, then stops uploading once the server accepts", async () => {
    let attempts = 0;
    let reads = 0;
    const check = createPushRegistrationCheck({
      read: async () => {
        reads++;
        return allowed;
      },
      changed: unchanged,
      register: async () => ++attempts > 1,
    });
    await check.check();
    await check.check();
    await check.check();
    expect(attempts).toBe(2);
    expect(reads).toBe(3);
  });

  test("foreground events during one attempt do not enqueue duplicate registrations", async () => {
    const attempt = Promise.withResolvers<boolean>();
    let attempts = 0;
    const check = createPushRegistrationCheck({
      read: async () => allowed,
      changed: unchanged,
      register: () => {
        attempts++;
        return attempt.promise;
      },
    });
    const first = check.check();
    expect(check.check()).toBe(first);
    await Promise.resolve();
    expect(attempts).toBe(1);
    expect(check.check()).toBe(first);
    attempt.resolve(true);
    await first;
    await check.check();
    expect(attempts).toBe(1);
  });

  test("system permission and the person's off switch both suppress registration", async () => {
    let permission: PushPermission = "denied";
    let turnedOff = false;
    let attempts = 0;
    const check = createPushRegistrationCheck({
      read: async () => ({ permission, turnedOff }),
      changed: unchanged,
      register: async () => {
        attempts++;
        return true;
      },
    });
    await check.check();
    permission = "undetermined";
    await check.check();
    permission = "granted";
    turnedOff = true;
    await check.check();
    expect(attempts).toBe(0);
    turnedOff = false;
    await check.check();
    expect(attempts).toBe(1);
    permission = "denied";
    await check.check();
    permission = "granted";
    await check.check();
    expect(attempts).toBe(2);
    turnedOff = true;
    await check.check();
    turnedOff = false;
    await check.check();
    expect(attempts).toBe(3);
  });

  test("a disposed provider neither updates state nor registers after a pending permission read", async () => {
    const read = Promise.withResolvers<typeof allowed>();
    let changes = 0;
    let attempts = 0;
    const check = createPushRegistrationCheck({
      read: () => read.promise,
      changed: () => changes++,
      register: async () => {
        attempts++;
        return true;
      },
    });
    const pending = check.check();
    check.dispose();
    read.resolve(allowed);
    await pending;
    await check.check();
    expect(changes).toBe(0);
    expect(attempts).toBe(0);
  });

  test("a native error does not reject an unobserved foreground event or prevent a later retry", async () => {
    let reads = 0;
    let attempts = 0;
    const check = createPushRegistrationCheck({
      read: async () => {
        if (++reads === 1) throw new Error("permission read failed");
        return allowed;
      },
      changed: unchanged,
      register: async () => {
        if (++attempts === 1) throw new Error("registration failed");
        return true;
      },
    });
    await check.check();
    await check.check();
    await check.check();
    await check.check();
    expect(attempts).toBe(2);
  });
});

const device = { token: "tok", platform: "ios", locale: "pt-BR", appId: "app", sandbox: false };
const places = [
  ["https://a.example", []],
  ["https://b.example", ["u2", "u1"]],
] as const;

describe("the push registration goes to the servers again only when it says something new, or once a day", () => {
  test("the same registration reads the same, whatever order its servers and accounts come in", () => {
    const key = registrationKey(device, places);
    expect(registrationKey(device, [places[1], places[0]])).toBe(key);
    expect(registrationKey(device, [["https://b.example", ["u1", "u2"]], places[0]])).toBe(key);
    // Anything it says changing makes it another.
    expect(registrationKey({ ...device, token: "new" }, places)).not.toBe(key);
    expect(registrationKey({ ...device, locale: "en" }, places)).not.toBe(key);
    expect(registrationKey({ ...device, sandbox: true }, places)).not.toBe(key);
    expect(registrationKey(device, [places[0]])).not.toBe(key);
    expect(registrationKey(device, [places[0], ["https://b.example", ["u1"]]])).not.toBe(key);
  });

  test("taken by every server less than a day ago, it waits; changed, a day old or never kept, it goes", () => {
    const key = registrationKey(device, places);
    const at = 1_000_000;
    const kept = keptRegistration(key, at);
    expect(registrationDue(kept, key, at + 60_000)).toBe(false);
    expect(registrationDue(kept, key, at + REREGISTER_MS - 1)).toBe(false);
    expect(registrationDue(kept, key, at + REREGISTER_MS)).toBe(true);
    expect(registrationDue(kept, registrationKey({ ...device, locale: "en" }, places), at + 1)).toBe(true);
    expect(registrationDue(null, key, at)).toBe(true);
    expect(registrationDue("not json", key, at)).toBe(true);
    // A clock set back past it: sent again.
    expect(registrationDue(kept, key, at - 1)).toBe(true);
  });

  test("asked for, it always goes; kept only once every server took it; forgotten with the token", () => {
    const push = readFileSync(join(import.meta.dir, "../src/lib/push.ts"), "utf8");
    expect(push).toContain(
      "if (!ask && !registrationDue(kept, key, Date.now()) && (await readValue(STORED.pushToken)) === token) return true;",
    );
    expect(push).toContain(
      "await writeValue(PUSH_REGISTERED, results.every(Boolean) ? keptRegistration(key, Date.now()) : null);",
    );
    const unregister = push.slice(push.indexOf("export function unregisterPush("));
    expect(unregister.match(/await writeValue\(PUSH_REGISTERED, null\);/g)).toHaveLength(2);
  });
});
