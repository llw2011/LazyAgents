import { afterAll, describe, expect, test } from "bun:test";
import { createHash, generateKeyPairSync, sign, verify } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { OpenAPIHono } from "@hono/zod-openapi";
import { registerMobileUpdatesRoutes } from "../src/routes/mobile-updates";

const directory = await mkdtemp(join(import.meta.dir, ".mobile-updates-"));
afterAll(() => rm(directory, { recursive: true, force: true }));
const keys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const bundle = Buffer.from("console.log('signed-update')");
const hash = createHash("sha256").update(bundle).digest("hex");
const name = `${hash}.js`;
const manifest = JSON.stringify({
  id: crypto.randomUUID(),
  createdAt: "2026-11-17T10:00:00.000Z",
  runtimeVersion: "0.1.2",
  metadata: { channel: "production", platform: "android" },
  launchAsset: {
    key: hash,
    hash: Buffer.from(hash, "hex").toString("base64url"),
    url: `https://updates.example/api/mobile-updates/assets/${name}`,
    contentType: "application/javascript",
  },
  assets: [],
  extra: {},
});
const signature = sign("RSA-SHA256", Buffer.from(manifest), keys.privateKey).toString("base64");
await mkdir(join(directory, "channels", "production"), { recursive: true });
await mkdir(join(directory, "assets"));
await writeFile(join(directory, "channels", "production", "0.1.2.json"), JSON.stringify({ manifest, signature }));
await writeFile(join(directory, "assets", name), bundle);
const api = new OpenAPIHono();
registerMobileUpdatesRoutes(api, directory);
const headers = {
  "expo-platform": "android",
  "expo-protocol-version": "1",
  "expo-runtime-version": "0.1.2",
  "expo-channel-name": "production",
  accept: "multipart/mixed,application/expo+json,application/json",
  "expo-expect-signature": 'sig, keyid="lazyagents-2026", alg="rsa-v1_5-sha256"',
};
const request = (override: Record<string, string> = {}) =>
  api.request("/mobile-updates/manifest", { headers: { ...headers, ...override } });

describe("signed Android update delivery", () => {
  test("serves the exact signed manifest bytes with protocol and no-cache headers", async () => {
    const response = await request();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/expo+json");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("expo-protocol-version")).toBe("1");
    expect(response.headers.get("expo-sfv-version")).toBe("0");
    expect(response.headers.get("expo-signature")).toContain(`sig="${signature}"`);
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes.toString()).toBe(manifest);
    expect(verify("RSA-SHA256", bytes, keys.publicKey, Buffer.from(signature, "base64"))).toBe(true);
    expect(
      verify(
        "RSA-SHA256",
        Buffer.from(manifest.replace("0.1.2", "0.1.3")),
        keys.publicKey,
        Buffer.from(signature, "base64"),
      ),
    ).toBe(false);
  });
  test("serves multipart to clients that request only multipart", async () => {
    const response = await request({ accept: "multipart/mixed" });
    expect(response.headers.get("content-type")).toStartWith("multipart/mixed; boundary=");
    const body = await response.text();
    expect(body).toContain('name="manifest"');
    expect(body).toContain(`expo-signature: sig="${signature}"`);
    expect(body).toContain(`\r\n\r\n${manifest}\r\n`);
  });
  test("does not deliver production code to another runtime or channel", async () => {
    const otherSlots: Record<string, string>[] = [
      { "expo-runtime-version": "0.1.1" },
      { "expo-runtime-version": "0.1.3" },
      { "expo-channel-name": "preview" },
    ];
    for (const override of otherSlots) {
      const response = await request(override);
      expect(response.status).toBe(204);
      expect(await response.text()).toBe("");
    }
    expect((await request({ "expo-platform": "ios" })).status).toBe(400);
  });
  test("rejects malformed headers, traversal and unsupported protocol or content types", async () => {
    for (const key of ["expo-runtime-version", "expo-channel-name"]) {
      for (const value of ["", "..", "../private", "x/y", "x\\y"])
        expect((await request({ [key]: value })).status).toBe(400);
    }
    expect((await request({ "expo-protocol-version": "0" })).status).toBe(406);
    expect((await request({ accept: "text/html" })).status).toBe(406);
    expect((await request({ accept: "application/json;q=0" })).status).toBe(406);
  });
  test("serves immutable bytes whose hash matches the signed manifest and exposes no arbitrary files", async () => {
    const response = await api.request(`/mobile-updates/assets/${name}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/javascript");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(
      createHash("sha256")
        .update(Buffer.from(await response.arrayBuffer()))
        .digest("hex"),
    ).toBe(hash);
    for (const file of [".env", "private-key.pem", "manifest.json", "..%2f.env", `${"0".repeat(64)}.js`]) {
      expect((await api.request(`/mobile-updates/assets/${file}`)).status).toBe(404);
    }
  });
  test("fails closed when a release file mismatches its runtime", async () => {
    await writeFile(join(directory, "channels", "production", "9.0.0.json"), JSON.stringify({ manifest, signature }));
    expect((await request({ "expo-runtime-version": "9.0.0" })).status).toBe(503);
  });
  test("serves Android's bundled vector XML assets with their declared content type", async () => {
    const vector = Buffer.from('<vector xmlns:android="http://schemas.android.com/apk/res/android"/>');
    const filename = `${createHash("sha256").update(vector).digest("hex")}.xml`;
    await writeFile(join(directory, "assets", filename), vector);
    const response = await api.request(`/mobile-updates/assets/${filename}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml");
    expect(Buffer.from(await response.arrayBuffer()).equals(vector)).toBe(true);
  });
  test("disabled hosting returns no update without a directory or credentials", async () => {
    const disabled = new OpenAPIHono();
    registerMobileUpdatesRoutes(disabled);
    const response = await disabled.request("/mobile-updates/manifest", { headers });
    expect(response.status).toBe(204);
  });
});
