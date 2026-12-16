/** The public release contains exactly these files. Never pass a directory or glob to gh. */
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { packageName, TARGETS, type Target } from "../native-package";
import { compareVersions } from "./semver";

export const repository = "llw2011/LazyAgents";

function validateVersion(version: string) {
  if (!/^[0-9][0-9A-Za-z.-]*$/.test(version) || compareVersions(version, version) !== 0) {
    throw new Error("Invalid release version");
  }
}

export function releaseNotes(version: string) {
  validateVersion(version);
  return `LazyAgents ${version}\n\nBased on agentes.chat by AGENTESCHAT, LLC. Independent fork.\n\nSource: https://github.com/${repository}/tree/v${version}`;
}

export function bundleName(version: string) {
  validateVersion(version);
  return `lazyagents_${version}_universal.app.tar.gz`;
}

export function releaseFiles(version: string) {
  const bundle = bundleName(version);
  const native = (Object.keys(TARGETS) as Target[]).flatMap((target) => {
    const name = packageName(version, target);
    return [name, `${name}.sha256`];
  });
  const dmg = `lazyagents_${version}_universal.dmg`;
  return {
    server: [...native, "native.json", "native.json.sig", "install.sh", "docker-compose.yml", "update-native.sh"],
    macos: [dmg, `${dmg}.sha256`, bundle, `${bundle}.sig`],
  };
}

export function sameFiles(actual: string[], expected: string[]) {
  if (actual.length !== expected.length || expected.some((name) => !actual.includes(name))) {
    throw new Error("Unexpected or missing release assets");
  }
}

export function checkedPaths(dir: string, expected: string[]) {
  if (!lstatSync(dir).isDirectory()) throw new Error("Invalid release directory");
  sameFiles(readdirSync(dir), expected);
  return expected.map((name) => {
    const file = join(dir, name);
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.nlink !== 1 || !stat.size) throw new Error("Invalid release file");
    return file;
  });
}

if (import.meta.main) {
  const [mode, version, path] = process.argv.slice(2);
  if (!version || !path) throw new Error("Expected a release group, version and path");
  const files = releaseFiles(version);
  if (mode === "draft") {
    const draft = JSON.parse(readFileSync(path, "utf8"));
    if (draft.isDraft !== true) throw new Error("Release already public");
    sameFiles(
      draft.assets.map((asset: { name: string }) => asset.name),
      [...files.server, ...files.macos],
    );
    console.log(releaseNotes(version));
  } else if (mode === "macos" || mode === "server") {
    console.log(checkedPaths(path, files[mode]).join("\n"));
  } else {
    throw new Error("Unknown release group");
  }
}
