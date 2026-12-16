import { afterAll, describe, expect, test } from "bun:test";
import { createHash, generateKeyPairSync, X509Certificate } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExpoConfig } from "expo/config";
import { nativeInputs, packageUpdate, type RuntimeSeal, signManifest } from "../scripts/package-update";

const directory = await mkdtemp(join(tmpdir(), ".ota-package-"));
afterAll(() => rm(directory, { recursive: true, force: true }));
for (const folder of ["apps/mobile/plugins", "apps/mobile/certs", "apps/mobile/assets", "export"])
  await mkdir(join(directory, folder), { recursive: true });
for (const name of ["bun.lock", "apps/mobile/package.json", "apps/mobile/app.config.ts"])
  await writeFile(join(directory, name), "fixture");
const certificatePem = await readFile(join(import.meta.dir, "../certs/ota.pem"), "utf8");
const certificate = new X509Certificate(certificatePem);
const wrongKey = generateKeyPairSync("rsa", { modulusLength: 2048 })
  .privateKey.export({ type: "pkcs8", format: "pem" })
  .toString();
const config: ExpoConfig = {
  name: "LazyAgents",
  slug: "lazyagents",
  version: "0.1.2",
  runtimeVersion: { policy: "appVersion" },
  android: { package: "com.llw.lazyagents" },
  extra: { variant: "production" },
  updates: {
    enabled: true,
    url: "https://updates.example/api/mobile-updates/manifest",
    requestHeaders: { "expo-channel-name": "production" },
    codeSigningMetadata: { keyid: "lazyagents-2026", alg: "rsa-v1_5-sha256" },
  },
};
const seal: RuntimeSeal = {
  runtimeVersion: "0.1.2",
  channel: "production",
  packageName: "com.llw.lazyagents",
  updateUrl: config.updates?.url ?? "",
  certificateSha256: createHash("sha256").update(certificate.raw).digest("hex"),
  apkSha256: "a".repeat(64),
  embeddedCreatedAt: "2026-01-01T00:00:00.000Z",
  inputs: await nativeInputs(directory),
};
const options = () => ({
  repo: directory,
  exportDir: join(directory, "export"),
  config: structuredClone(config),
  seal: structuredClone(seal),
  output: join(directory, crypto.randomUUID()),
  certificatePem,
  privateKeyPem: wrongKey,
});

describe("Android OTA publishing guards", () => {
  test("cannot sign with a private key different from the APK certificate", () => {
    expect(() => signManifest("{}", wrongKey, certificatePem)).toThrow("does not match");
  });
  test("rejects a changed runtime, package, channel, host or signing identity before exporting", async () => {
    for (const mutate of [
      (c: ExpoConfig) => {
        c.version = "0.1.3";
      },
      (c: ExpoConfig) => {
        c.android = { package: "another.app" };
      },
      (c: ExpoConfig) => {
        c.extra = { variant: "preview" };
      },
      (c: ExpoConfig) => {
        c.updates = { ...c.updates, url: "https://other.example/api/mobile-updates/manifest" };
      },
      (c: ExpoConfig) => {
        c.updates = { ...c.updates, requestHeaders: { "expo-channel-name": "preview" } };
      },
    ]) {
      const input = options();
      mutate(input.config);
      await expect(packageUpdate(input)).rejects.toThrow("does not match");
    }
  });
  test("a dependency or native configuration change requires a new APK", async () => {
    const input = options();
    input.seal.inputs["bun.lock"] = "outdated";
    await expect(packageUpdate(input)).rejects.toThrow("Native inputs changed");
  });
  test("accepts Expo public config without signing metadata while retaining the certificate check", async () => {
    const input = options();
    if (input.config.updates) delete input.config.updates.codeSigningMetadata;
    input.seal.certificateSha256 = "wrong-certificate";
    await expect(packageUpdate(input)).rejects.toThrow("does not match");
  });
  test("refuses an iOS-only export", async () => {
    await writeFile(
      join(directory, "export/metadata.json"),
      JSON.stringify({ version: 0, bundler: "metro", fileMetadata: { ios: {} } }),
    );
    await expect(packageUpdate(options())).rejects.toThrow("Invalid Android Expo export");
  });
  test("does not publish an export file outside its directory", async () => {
    await writeFile(
      join(directory, "export/metadata.json"),
      JSON.stringify({
        version: 0,
        bundler: "metro",
        fileMetadata: { android: { bundle: "../bun.lock", assets: [] } },
      }),
    );
    await expect(packageUpdate(options())).rejects.toThrow("Invalid export asset path");
  });
  test("does not publish an update older than the embedded bundle", async () => {
    const input = options();
    input.seal.embeddedCreatedAt = "2099-01-01T00:00:00.000Z";
    await expect(packageUpdate(input)).rejects.toThrow("newer than the APK");
  });
});
