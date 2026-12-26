import { mock } from "bun:test";
import assert from "node:assert/strict";

// A separate process keeps native-module doubles out of the other mobile tests.
const kept = new Map<string, string>();
mock.module("expo-secure-store", () => ({
  getItem: (key: string) => kept.get(key) ?? null,
  getItemAsync: async (key: string) => kept.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void kept.set(key, value),
  deleteItemAsync: async (key: string) => void kept.delete(key),
}));
mock.module("expo-constants", () => ({ default: { expoConfig: {} } }));
mock.module("expo-device", () => ({ isDevice: true }));
mock.module("expo-file-system", () => ({ File: class {}, Paths: {} }));
mock.module("react-native", () => ({ Platform: { OS: "android" } }));
const current = "https://current.example";
const other = "https://other.example";
let servers = [current];
mock.module("../../src/lib/server", () => ({
  accountsSharing: () => [],
  placeAccounts: () => ({}),
  placeKey: () => current,
  signedInServers: () => servers,
}));
let nativeToken = async () => ({ data: "token-new", type: "android" });
mock.module("expo-notifications", () => ({
  getPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  getDevicePushTokenAsync: () => nativeToken(),
  setAutoServerRegistrationEnabledAsync: async () => {},
}));
const remote = new Map<string, Set<string>>();
const requests: { method: string; server: string; token: string }[] = [];
let beforePost = async () => {};
mock.module("../../src/features/calls/rings", () => ({ pushRings: () => {} }));
mock.module("../../src/lib/auth", () => ({
  authedFetch: async (url: string, init: RequestInit, server: string) => {
    const method = init.method ?? "GET";
    const token =
      method === "POST"
        ? (JSON.parse(String(init.body)) as { token: string }).token
        : decodeURIComponent(url.slice(url.lastIndexOf("/") + 1));
    requests.push({ method, server, token });
    if (method === "POST") await beforePost();
    const tokens = remote.get(server) ?? new Set<string>();
    if (method === "POST") tokens.add(token);
    else if (method === "DELETE") tokens.delete(token);
    remote.set(server, tokens);
    return new Response(null, { status: 204 });
  },
}));
const { registerForPush, unregisterPush, unregisterPushOn } = await import("../../src/lib/push");
const { readValue, STORED, writeValue } = await import("../../src/lib/storage");
const register = (ask = false) => registerForPush({ ask, locale: "en" });
const scenario = process.argv[2];

if (scenario === "off-before-start") {
  const queued = register(true);
  const off = unregisterPush();
  assert.equal(await queued, false);
  await off;
  assert.equal(await readValue(STORED.pushOff), "1");
  assert.equal(requests.length, 0);
} else if (scenario === "off-during-token") {
  const started = Promise.withResolvers<void>();
  const token = Promise.withResolvers<{ data: string; type: string }>();
  nativeToken = () => {
    started.resolve();
    return token.promise;
  };
  const pending = register();
  await started.promise;
  const off = unregisterPush();
  token.resolve({ data: "token-new", type: "android" });
  await pending;
  await off;
  assert.equal(await readValue(STORED.pushOff), "1");
  assert.equal(await readValue(STORED.pushToken), null);
  assert.equal(remote.get(current)?.size ?? 0, 0);
  const count = requests.length;
  assert.equal(await register(), false);
  assert.equal(requests.length, count);
} else if (
  scenario === "off-during-upload" ||
  scenario === "on-after-off" ||
  scenario === "leave-one-server" ||
  scenario === "sign-out-last"
) {
  const started = Promise.withResolvers<void>();
  const upload = Promise.withResolvers<void>();
  beforePost = () => {
    started.resolve();
    return upload.promise;
  };
  if (scenario === "leave-one-server") servers = [other, current];
  await writeValue(STORED.pushToken, "token-old");
  for (const server of servers) remote.set(server, new Set(["token-old"]));
  const pending = register();
  await started.promise;
  const queued = register(true);
  const off =
    scenario === "leave-one-server"
      ? unregisterPushOn(current)
      : unregisterPush({ optOut: scenario !== "sign-out-last" });
  const on = scenario === "on-after-off" ? register(true) : null;
  upload.resolve();
  await pending;
  assert.equal(await queued, false);
  await off;
  if (on) {
    assert.equal(await on, true);
    assert.equal(await readValue(STORED.pushOff), null);
    assert.deepEqual([...(remote.get(current) ?? [])], ["token-new"]);
  } else {
    assert.equal(remote.get(current)?.size, 0);
    if (scenario === "leave-one-server") {
      assert.deepEqual([...(remote.get(other) ?? [])], ["token-new"]);
      assert.equal(await readValue(STORED.pushToken), "token-new");
      assert.equal(await readValue(STORED.pushOff), null);
    } else if (scenario === "sign-out-last") {
      assert.equal(await readValue(STORED.pushOff), null);
      assert.equal(await readValue(STORED.pushToken), null);
    } else {
      assert.equal(await readValue(STORED.pushOff), "1");
      assert.equal(await readValue(STORED.pushToken), null);
      const count = requests.length;
      assert.equal(await register(), false);
      assert.equal(requests.length, count);
    }
  }
} else if (scenario === "failed-upload") {
  beforePost = async () => {
    throw new Error("offline");
  };
  assert.equal(await register(), false);
  await unregisterPush();
  assert.equal(await readValue(STORED.pushOff), "1");
  beforePost = async () => {};
  assert.equal(await register(true), true);
  assert.equal(await readValue(STORED.pushOff), null);
  assert.deepEqual([...(remote.get(current) ?? [])], ["token-new"]);
} else {
  throw new Error("Unknown push lifecycle scenario");
}
console.log("push lifecycle passed");
