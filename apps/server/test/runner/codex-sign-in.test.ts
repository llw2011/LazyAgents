import { afterEach, expect, test } from "bun:test";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseCodexModels, readCodexAccount } from "../../runner/codex-account";
import { codexAccountOf, codexLoginStatusOf } from "../../runner/codex-sign-in";
import { cachedExecutors, detectExecutors } from "../../runner/executors";
import { removeDirs, tempDir } from "./helpers";

const dirs: string[] = [];
const ACCOUNT = process.env.FAKE_CODEX_ACCOUNT;
const NO_APP = process.env.FAKE_CODEX_NO_APP;
afterEach(() => {
  delete process.env.FAKE_CODEX_LOG;
  delete process.env.FAKE_CODEX_MODELS;
  if (ACCOUNT === undefined) delete process.env.FAKE_CODEX_ACCOUNT;
  else process.env.FAKE_CODEX_ACCOUNT = ACCOUNT;
  if (NO_APP === undefined) delete process.env.FAKE_CODEX_NO_APP;
  else process.env.FAKE_CODEX_NO_APP = NO_APP;
  removeDirs(dirs);
});

const posix = process.platform !== "win32";
const FAKE = path.join(import.meta.dir, "fake-codex-app.mjs");
const NOT_FOUND = { status: null, stdout: "", error: Object.assign(new Error("spawn ENOENT"), { code: "ENOENT" }) };

function fakeCodex() {
  const root = tempDir("codex-sign-in-");
  dirs.push(root);
  const bin = path.join(root, "codex");
  writeFileSync(bin, `#!/bin/sh\nexec "${process.execPath}" "${FAKE}" "$@"\n`);
  chmodSync(bin, 0o755);
  return bin;
}

test("codex login status: ChatGPT and an API key are signed in, anything else isn't", () => {
  expect(codexLoginStatusOf(0, "Logged in using ChatGPT\n")).toEqual({ loggedIn: true, authMethod: "chatgpt" });
  // An `auth.json` with a key only (an older `codex login --api-key`): its hint is never kept.
  expect(codexLoginStatusOf(0, "API key configured - sk-proj-***abcd\n")).toEqual({
    loggedIn: true,
    authMethod: "api_key",
  });
  expect(codexLoginStatusOf(0, "Logged in using an API key - sk-***abcd\n")).toEqual({
    loggedIn: true,
    authMethod: "api_key",
  });
  expect(codexLoginStatusOf(1, "Not logged in\n")).toEqual({ loggedIn: false });
  expect(codexLoginStatusOf(0, "Not logged in\n")).toEqual({ loggedIn: false });
  expect(codexLoginStatusOf(null, "")).toEqual({ loggedIn: false });
});

test("account/read: a ChatGPT plan, an API key, a model provider of its own, or signed out", () => {
  const chatgpt = { account: { type: "chatgpt", planType: "pro", email: null }, requiresOpenaiAuth: true };
  expect(codexAccountOf(chatgpt)).toEqual({ loggedIn: true, authMethod: "chatgpt", plan: "pro" });
  expect(codexAccountOf({ account: { type: "apiKey" }, requiresOpenaiAuth: true })).toEqual({
    loggedIn: true,
    authMethod: "api_key",
  });
  // A provider in config.toml that needs no OpenAI sign-in thinks as it is.
  expect(codexAccountOf({ account: null, requiresOpenaiAuth: false })).toEqual({
    loggedIn: true,
    authMethod: "provider",
  });
  expect(codexAccountOf({ account: null, requiresOpenaiAuth: true })).toEqual({ loggedIn: false });
  expect(codexAccountOf({ account: null })).toEqual({ loggedIn: false });
  // A plan word that isn't one is left out.
  expect(codexAccountOf({ account: { type: "chatgpt", planType: "a b c" } })).toEqual({
    loggedIn: true,
    authMethod: "chatgpt",
  });
  expect(codexAccountOf(null)).toBeNull();
  expect(codexAccountOf({ account: "x" })).toBeNull();
});

test.if(posix)("readCodexAccount asks the app-server, and says nothing where it can't", async () => {
  const bin = fakeCodex();
  const log = path.join(path.dirname(bin), "log.jsonl");
  process.env.FAKE_CODEX_LOG = log;
  expect(await readCodexAccount({ bin, version: "codex-cli 0.169.0" })).toEqual({
    loggedIn: true,
    authMethod: "chatgpt",
    plan: "plus",
  });
  // Open a moment: with plugins on, it would begin the account's downloads and cut them short each time.
  expect(JSON.parse(readFileSync(log, "utf8").split("\n")[0] ?? "").args).toEqual([
    "app-server",
    "-c",
    "features.plugins=false",
  ]);
  process.env.FAKE_CODEX_ACCOUNT = "apiKey";
  expect(await readCodexAccount({ bin, version: "codex-cli 0.169.0" })).toEqual({
    loggedIn: true,
    authMethod: "api_key",
  });
  process.env.FAKE_CODEX_ACCOUNT = "provider";
  expect(await readCodexAccount({ bin, version: "codex-cli 0.169.0" })).toEqual({
    loggedIn: true,
    authMethod: "provider",
  });
  process.env.FAKE_CODEX_ACCOUNT = "none";
  expect(await readCodexAccount({ bin, version: "codex-cli 0.169.0" })).toEqual({ loggedIn: false });
  // Too old for the app-server this reads: never started.
  expect(await readCodexAccount({ bin, version: "codex-cli 0.100.0" })).toBeNull();
  // No app-server (an older CLI that says otherwise): no answer, not "signed out".
  process.env.FAKE_CODEX_NO_APP = "1";
  expect(await readCodexAccount({ bin, version: "codex-cli 0.169.0", timeoutMs: 3000 })).toBeNull();
});

test.if(posix)("Codex status and explicit models use separate requests in the same app-server", async () => {
  const bin = fakeCodex();
  const log = path.join(path.dirname(bin), "requests.jsonl");
  const env = { FAKE_CODEX_LOG: log, FAKE_CODEX_MODELS: "1", FAKE_CODEX_ACCOUNT: "none" };
  const opts = { bin, env, version: "codex-cli 0.169.0" };
  const methods = () =>
    readFileSync(log, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line).rpc)
      .filter(Boolean);
  expect(await readCodexAccount(opts)).toEqual({ loggedIn: false });
  expect(methods()).toEqual(["initialize", "account/read"]);
  expect(await readCodexAccount({ ...opts, includeModels: true })).toEqual({ loggedIn: false });
  expect(methods().slice(2)).toEqual(["initialize", "account/read"]);
  env.FAKE_CODEX_ACCOUNT = "chatgpt";
  expect(await readCodexAccount({ ...opts, includeModels: true })).toEqual({
    loggedIn: true,
    authMethod: "chatgpt",
    plan: "plus",
    models: [
      { id: "gpt-9-nova", label: "GPT-9 Nova", efforts: ["low", "medium", "high", "xhigh", "max", "ultra"] },
      { id: "gpt-9-nova-mini", label: "GPT-9 Nova Mini" },
    ],
  });
  expect(methods().slice(4)).toEqual(["initialize", "account/read", "model/list"]);
  expect(await readCodexAccount({ ...opts, includeModels: true, env: { ...env, FAKE_CODEX_MODELS: "" } })).toEqual({
    loggedIn: true,
    authMethod: "chatgpt",
    plan: "plus",
  });
  expect(parseCodexModels(null)).toEqual([]);
  expect(parseCodexModels({ data: [{ displayName: "no id" }, { model: "gpt-9" }] })).toEqual([{ id: "gpt-9" }]);
  expect(parseCodexModels({ data: [null, { model: "bad id" }, { model: "gpt-9" }, { id: "gpt-9" }] })).toEqual([
    { id: "gpt-9" },
  ]);
  // The levels each model takes, as Codex's app-server lists them.
  expect(
    parseCodexModels({
      data: [
        {
          model: "gpt-9",
          supportedReasoningEfforts: [
            { reasoningEffort: "low", description: "Fast" },
            { reasoningEffort: "high", description: "Deep" },
          ],
        },
      ],
    }),
  ).toEqual([{ id: "gpt-9", efforts: ["low", "high"] }]);
});

test("Codex discovery asks for models only on request and keeps a compatible list across status reads", async () => {
  const root = tempDir("codex-list-");
  dirs.push(root);
  const file = path.join(root, "executors.json");
  const calls: boolean[] = [];
  let version = "0.169.0";
  const models = [{ id: "test-model" }];
  const cache = cachedExecutors({
    file,
    run: (command) => (command === "codex" ? { status: 0, stdout: version } : NOT_FOUND),
    codexSignIn: async (_bin, _version, includeModels) => {
      calls.push(Boolean(includeModels));
      return { loggedIn: true, ...(includeModels ? { models } : {}) };
    },
  });
  const cold = cache.ready();
  const explicit = cache.fresh(undefined, true);
  await Promise.all([cold, explicit]);
  expect(calls).toEqual([false, true]);
  expect(cache().codex?.models).toEqual(models);
  await cache.ready();
  await cache.fresh("grok", true);
  expect(calls).toEqual([false, true]);
  await cache.fresh("codex");
  expect(calls).toEqual([false, true, false]);
  expect(cachedExecutors({ file })().codex?.models).toEqual(models);
  version = "0.170.0";
  await cache.fresh("codex");
  expect(cache().codex?.models).toBeUndefined();
  await cache.fresh("codex", true);
  expect(cache().codex?.models).toEqual(models);
});

test("detection: the computer's own Codex says how it is signed in, only when asked", async () => {
  const run = (command: string, args: string[]) => {
    if (command !== "codex") return { ...NOT_FOUND };
    if (args[0] === "--version") return { status: 0, stdout: "codex-cli 0.169.0\n" };
    if (args[0] === "login") return { status: 0, stdout: "", stderr: "API key configured - sk-***abcd\n" };
    return { ...NOT_FOUND };
  };
  // Without the question, only its version (as before).
  expect((await detectExecutors(run)).found.codex).toEqual({ version: "codex-cli 0.169.0" });
  // The app-server answers: its word stands, a sign-out included.
  const provider = async () => ({ loggedIn: true, authMethod: "provider" as const });
  expect((await detectExecutors(run, {}, {}, undefined, undefined, undefined, provider)).found.codex).toEqual({
    version: "codex-cli 0.169.0",
    loggedIn: true,
    authMethod: "provider",
  });
  const out = async () => ({ loggedIn: false });
  expect((await detectExecutors(run, {}, {}, undefined, undefined, undefined, out)).found.codex).toEqual({
    version: "codex-cli 0.169.0",
    loggedIn: false,
  });
  // It couldn't tell: `codex login status`, believed on a sign-in only.
  const unknown = async () => null;
  expect((await detectExecutors(run, {}, {}, undefined, undefined, undefined, unknown)).found.codex).toEqual({
    version: "codex-cli 0.169.0",
    loggedIn: true,
    authMethod: "api_key",
  });
  // A stale listing cannot make a signed-out login look usable.
  const models = [{ id: "gpt-9-nova", label: "GPT-9 Nova" }];
  const listing = async () => ({ loggedIn: false, models });
  expect((await detectExecutors(run, {}, {}, undefined, undefined, undefined, listing)).found.codex).toEqual({
    version: "codex-cli 0.169.0",
    loggedIn: false,
  });
  const signedOut = (command: string, args: string[]) =>
    args[0] === "login" ? { status: 1, stdout: "Not logged in\n" } : run(command, args);
  expect((await detectExecutors(signedOut, {}, {}, undefined, undefined, undefined, unknown)).found.codex).toEqual({
    version: "codex-cli 0.169.0",
  });
});
