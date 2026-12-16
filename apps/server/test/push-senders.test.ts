import { describe, expect, test } from "bun:test";
import { createFakePushSender } from "@agenteschat/adapters";
import { loadConfig } from "@agenteschat/config";
import { apnsKeyGaps, apnsKeyOf, directPushSenders, phonePushMode } from "../src/push-senders";

const base = { DATABASE_URL: "postgres://localhost/test", AGENTES_SECRET: "s".repeat(48) };
const config = (env: Record<string, string> = {}) => loadConfig({ ...base, ...env });

describe("phone push without the Apple key (ADR 0178)", () => {
  test("no APNS variable: the server starts, has no iPhone sender, and warns about nothing", () => {
    const c = config();
    expect(apnsKeyOf(c)).toBeNull();
    expect(apnsKeyGaps(c)).toEqual([]);
    expect(directPushSenders(c)).toEqual({ android: null, ios: null });
  });

  test("some of the three: named as missing, and still no sender", () => {
    const c = config({ APNS_KEY_ID: "ABC123DEFG" });
    expect(apnsKeyGaps(c)).toEqual(["APNS_KEY", "APNS_TEAM_ID"]);
    expect(directPushSenders(c).ios).toBeNull();
  });

  test("auto: its own credentials, else none (this fork has no push relay)", () => {
    const c = config({ PUBLIC_URL: "https://chat.example.com" });
    expect(phonePushMode(c, createFakePushSender())).toBe("direct");
    expect(phonePushMode(c, null)).toBe("off");
  });

  test("a set PUSH_SENDER is what was asked, whatever the credentials", () => {
    for (const mode of ["direct", "off"] as const) {
      expect(phonePushMode(config({ PUSH_SENDER: mode }), null)).toBe(mode);
    }
  });
});
