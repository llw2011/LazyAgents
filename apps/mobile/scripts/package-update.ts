import { createHash, createPrivateKey, randomUUID, sign, verify, X509Certificate } from "node:crypto";
import { mkdir, readdir, readFile, realpath, writeFile } from "node:fs/promises";
import { basename, extname, join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import type { ExpoConfig } from "expo/config";

const sha256 = (bytes: Uint8Array | string) => createHash("sha256").update(bytes).digest("hex");
const KEY_ID = "lazyagents-2026";
const extensions: Record<string, string> = {
  hbc: "application/javascript",
  js: "application/javascript",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  json: "application/json",
  xml: "application/xml",
  bin: "application/octet-stream",
};

/** Seal native inputs alongside the APK. An OTA cannot silently change them while reusing its runtime version. */
export async function nativeInputs(repo: string): Promise<Record<string, string>> {
  const files = ["bun.lock", "apps/mobile/package.json", "apps/mobile/app.config.ts"];
  async function visit(relative: string) {
    for (const entry of await readdir(join(repo, relative), { withFileTypes: true })) {
      const file = `${relative}/${entry.name}`;
      if (entry.isSymbolicLink()) throw new Error(`Unexpected symlink: ${file}`);
      if (entry.isDirectory()) await visit(file);
      else files.push(file);
    }
  }
  for (const dir of ["plugins", "certs", "assets"]) await visit(`apps/mobile/${dir}`);
  const inputs: Record<string, string> = {};
  for (const file of files.sort()) inputs[file] = sha256(await readFile(join(repo, file)));
  return inputs;
}

export interface RuntimeSeal {
  runtimeVersion: string;
  channel: string;
  packageName: string;
  updateUrl: string;
  certificateSha256: string;
  apkSha256: string;
  embeddedCreatedAt: string;
  inputs: Record<string, string>;
}

/** Sign bytes offline; neither the serving process nor the APK ever receives the private key. */
export function signManifest(manifest: string, privateKeyPem: string, certificatePem: string) {
  const certificate = new X509Certificate(certificatePem);
  const now = Date.now();
  if (now < Date.parse(certificate.validFrom) || now > Date.parse(certificate.validTo))
    throw new Error("Expired OTA certificate");
  if (!certificate.verify(certificate.publicKey)) throw new Error("OTA certificate must be self-signed");
  const privateKey = createPrivateKey(privateKeyPem);
  if (privateKey.asymmetricKeyType !== "rsa") throw new Error("Expected an RSA signing key");
  const signature = sign("RSA-SHA256", Buffer.from(manifest), privateKey);
  if (!verify("RSA-SHA256", Buffer.from(manifest), certificate.publicKey, signature))
    throw new Error("Signing key does not match the APK certificate");
  return signature.toString("base64");
}

type ExportMetadata = {
  version: number;
  bundler: string;
  fileMetadata: {
    android?: { bundle: string; assets: { path: string; ext: string }[] };
  };
};

export async function packageUpdate(options: {
  repo: string;
  exportDir: string;
  config: ExpoConfig;
  seal: RuntimeSeal;
  output: string;
  privateKeyPem: string;
  certificatePem: string;
}) {
  const { config, seal } = options;
  const channel = config.extra?.variant;
  const certificateHash = sha256(new X509Certificate(options.certificatePem).raw);
  if (
    config.version !== seal.runtimeVersion ||
    typeof config.runtimeVersion !== "object" ||
    config.runtimeVersion.policy !== "appVersion" ||
    config.android?.package !== seal.packageName ||
    channel !== seal.channel ||
    config.updates?.url !== seal.updateUrl ||
    config.updates?.enabled !== true ||
    config.updates?.requestHeaders?.["expo-channel-name"] !== channel ||
    // Expo's public config strips signing metadata. The APK certificate and native-input seal remain authoritative.
    (config.updates?.codeSigningMetadata &&
      (config.updates.codeSigningMetadata.keyid !== KEY_ID ||
        config.updates.codeSigningMetadata.alg !== "rsa-v1_5-sha256")) ||
    certificateHash !== seal.certificateSha256
  ) {
    throw new Error("Export configuration does not match the installed runtime seal");
  }
  if (JSON.stringify(await nativeInputs(options.repo)) !== JSON.stringify(seal.inputs)) {
    throw new Error("Native inputs changed: build a new APK and runtime before publishing");
  }
  if (!/^[a-z][a-z0-9-]{0,31}$/.test(channel) || !/^[0-9]+\.[0-9]+\.[0-9]+$/.test(seal.runtimeVersion))
    throw new Error("Invalid update slot");
  const updateUrl = new URL(seal.updateUrl);
  if (
    updateUrl.protocol !== "https:" ||
    updateUrl.pathname !== "/api/mobile-updates/manifest" ||
    updateUrl.search ||
    updateUrl.hash ||
    updateUrl.username ||
    updateUrl.password
  )
    throw new Error("Invalid HTTPS update URL");
  const exported = await realpath(options.exportDir);
  const metadata: ExportMetadata = JSON.parse(await readFile(join(exported, "metadata.json"), "utf8"));
  const android = metadata.fileMetadata?.android;
  if (metadata.version !== 0 || metadata.bundler !== "metro" || !android || !Array.isArray(android.assets))
    throw new Error("Invalid Android Expo export");
  const createdAt = new Date().toISOString();
  if (Date.parse(createdAt) <= Date.parse(seal.embeddedCreatedAt))
    throw new Error("Update must be newer than the APK bundle");
  await mkdir(options.output, { recursive: false });
  await mkdir(join(options.output, "assets"));
  const inventory: { name: string; bytes: number; sha256: string; source: string }[] = [];
  async function asset(relative: string, ext: string, launch = false) {
    const path = await realpath(resolve(exported, relative));
    if (!path.startsWith(exported + sep) || !extensions[ext]) throw new Error("Invalid export asset path or type");
    const bytes = await readFile(path);
    const hash = sha256(bytes);
    const name = `${hash}.${ext}`;
    if (!inventory.some((a) => a.name === name)) {
      await writeFile(join(options.output, "assets", name), bytes, { flag: "wx" });
      inventory.push({ name, bytes: bytes.length, sha256: hash, source: relative });
    }
    assetBytes[launch ? hash : basename(relative, extname(relative))] = bytes.length;
    return {
      hash: Buffer.from(hash, "hex").toString("base64url"),
      // Metro's exported asset filename is its reference key. The content hash is a different digest.
      key: launch ? hash : basename(relative, extname(relative)),
      contentType: extensions[ext],
      ...(!launch ? { fileExtension: `.${ext}` } : {}),
      url: `${updateUrl.origin}/api/mobile-updates/assets/${name}`,
    };
  }
  const assetBytes: Record<string, number> = {};
  const launchAsset = await asset(android.bundle, android.bundle.endsWith(".hbc") ? "hbc" : "js", true);
  const assets = [];
  for (const item of android.assets) assets.push(await asset(item.path, item.ext));
  const manifest = JSON.stringify({
    id: randomUUID(),
    createdAt,
    runtimeVersion: seal.runtimeVersion,
    launchAsset,
    assets,
    metadata: { channel, platform: "android" },
    // Each asset's size by its key: the phone's Check for updates shows the bytes read, not a mean of assets.
    extra: { expoClient: config, assetBytes },
  });
  const signature = signManifest(manifest, options.privateKeyPem, options.certificatePem);
  const channelDir = join(options.output, "channels", channel);
  await mkdir(channelDir, { recursive: true });
  await writeFile(join(channelDir, `${seal.runtimeVersion}.json`), `${JSON.stringify({ manifest, signature })}\n`, {
    flag: "wx",
  });
  const report = {
    id: JSON.parse(manifest).id,
    createdAt,
    runtimeVersion: seal.runtimeVersion,
    channel,
    revision: config.extra?.otaRelease?.revision,
    manifestSha256: sha256(manifest),
    certificateSha256: certificateHash,
    apkSha256: seal.apkSha256,
    nativeInputsMatch: true,
    assets: inventory,
  };
  await writeFile(join(options.output, "release.json"), `${JSON.stringify(report, null, 2)}\n`, { flag: "wx" });
  return report;
}

if (import.meta.main) {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      "export-dir": { type: "string" },
      config: { type: "string" },
      seal: { type: "string" },
      output: { type: "string" },
      certificate: { type: "string" },
      repo: { type: "string", default: process.cwd() },
    },
  });
  if (!values["export-dir"] || !values.config || !values.seal || !values.output || !values.certificate)
    throw new Error(
      "Required: --export-dir --config --seal --output --certificate [--repo]. Private key is read from stdin.",
    );
  const result = await packageUpdate({
    repo: values.repo ?? process.cwd(),
    exportDir: values["export-dir"],
    config: JSON.parse(await readFile(values.config, "utf8")),
    seal: JSON.parse(await readFile(values.seal, "utf8")),
    output: values.output,
    certificatePem: await readFile(values.certificate, "utf8"),
    privateKeyPem: await Bun.stdin.text(),
  });
  console.log(JSON.stringify({ ...result, assets: result.assets.length }, null, 2));
}
