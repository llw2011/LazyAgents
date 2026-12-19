import { expect, test } from "bun:test";
import { parseAccounts } from "../src/machine-protocol";

const ID = "0193eeee-0000-7000-8000-000000000001";

test("only signed-in Codex logins can report bounded, fresh model ids", () => {
  const one = { id: ID, kind: "codex", loggedIn: true };
  const at = new Date().toISOString();
  const ids = [
    "gpt-6.3-astra",
    "auto",
    "bad id",
    "-flag",
    42,
    "gpt-6.3-astra",
    ...Array.from({ length: 100 }, (_, i) => `gpt-${i}`),
  ];
  const login = { ...one, codexModels: { at, ids, identity: "private" } };
  const [valid, old, invalid, out, other] = parseAccounts([
    login,
    { ...one, codexModels: { at: new Date(Date.now() - 86_401_000).toISOString(), ids } },
    { ...one, codexModels: { at, ids: "bad" } },
    { ...login, loggedIn: false },
    { ...login, kind: "claude_code" },
  ]);
  expect(valid?.codexModels?.ids).toHaveLength(80);
  expect(valid?.codexModels?.ids.slice(0, 2)).toEqual(["gpt-6.3-astra", "gpt-0"]);
  expect(valid?.codexModels).not.toHaveProperty("identity");
  for (const row of [old, invalid, out, other]) expect(row?.codexModels).toBeUndefined();
});

test("hello.accounts: why an account was signed out is checked, and dropped while it reads signed in", () => {
  const signedOut = {
    at: "2026-12-04T10:00:00Z",
    by: "task",
    httpStatus: 401,
    cause: "auth_rejected",
    said: `OAuth\u0007 token has been revoked ${"x".repeat(500)}`,
    retried: true,
  };
  const [out] = parseAccounts([{ id: ID, kind: "claude_code", loggedIn: false, signedOut }]);
  expect(out?.signedOut).toMatchObject({
    at: "2026-12-04T10:00:00.000Z",
    by: "task",
    httpStatus: 401,
    cause: "auth_rejected",
    retried: true,
  });
  expect(out?.signedOut?.said).toStartWith("OAuth  token has been revoked");
  expect(out?.signedOut?.said?.length).toBe(300);
  const odd = { at: "yesterday", by: "probe", httpStatus: 9000, cause: "nope", retried: "yes" };
  expect(parseAccounts([{ id: ID, kind: "claude_code", loggedIn: false, signedOut: odd }])[0]?.signedOut).toBe(
    undefined,
  );
  expect(
    parseAccounts([{ id: ID, kind: "claude_code", loggedIn: false, signedOut: { ...odd, at: signedOut.at } }])[0]
      ?.signedOut,
  ).toEqual({ at: "2026-12-04T10:00:00.000Z", retried: false });
  expect(parseAccounts([{ id: ID, kind: "claude_code", loggedIn: true, signedOut }])[0]?.signedOut).toBe(undefined);
});
