/** Public manifest for the signed universal macOS bundle on the version tag. */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { bundleName, releaseNotes, repository, windowsName } from "./release-assets";

export interface LatestJson {
  version: string;
  notes: string;
  pub_date: string;
  platforms: Record<string, { signature: string; url: string }>;
}

/** The universal app serves both chips; `-app` names the bundle type the updater asks for first. */
export const MAC_PLATFORMS = ["darwin-aarch64", "darwin-x86_64", "darwin-aarch64-app", "darwin-x86_64-app"] as const;

/** The NSIS installer is the Windows update: Tauri asks for `-nsis` first, then the bare platform. */
export const WINDOWS_PLATFORMS = ["windows-x86_64", "windows-x86_64-nsis"] as const;

export function latestJson(input: {
  version: string;
  signature: string;
  windowsSignature?: string;
  date?: string;
}): LatestJson {
  const version = input.version.replace(/^v/, "");
  const url = `https://github.com/${repository}/releases/download/v${version}/${bundleName(version)}`;
  const signature = input.signature.trim();
  if (!signature) throw new Error("empty signature");
  const pub_date = new Date(input.date ?? Date.now()).toISOString().replace(/\.\d{3}Z$/, "Z");
  const platforms = Object.fromEntries(MAC_PLATFORMS.map((p) => [p, { signature, url }]));
  if (input.windowsSignature !== undefined) {
    const winSig = input.windowsSignature.trim();
    if (!winSig) throw new Error("empty Windows signature");
    const winUrl = `https://github.com/${repository}/releases/download/v${version}/${windowsName(version)}`;
    for (const p of WINDOWS_PLATFORMS) platforms[p] = { signature: winSig, url: winUrl };
  }
  return { version, notes: releaseNotes(version), pub_date, platforms };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      version: { type: "string" },
      sig: { type: "string" },
      "windows-sig": { type: "string" },
      date: { type: "string" },
      out: { type: "string", default: "latest.json" },
    },
  });
  if (!values.version || !values.sig) {
    console.error(
      "Usage: bun scripts/fork/latest-json.ts --version <v> --sig <file.sig> [--windows-sig <file.sig>] [--out f]",
    );
    process.exit(2);
  }
  const json = latestJson({
    version: values.version,
    signature: readFileSync(values.sig, "utf8"),
    windowsSignature: values["windows-sig"] ? readFileSync(values["windows-sig"], "utf8") : undefined,
    date: values.date,
  });
  writeFileSync(values.out, `${JSON.stringify(json, null, 2)}\n`);
  console.log(`${values.out}: ${json.version}, ${Object.keys(json.platforms).join(", ")}`);
}
