/** The public release contains exactly these files. Never pass a directory or glob to gh. */
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { type NativeManifest, packageName, TARGETS, type Target } from "../native-package";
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

export function windowsName(version: string) {
  validateVersion(version);
  return `lazyagents_${version}_x64-setup.exe`;
}

export function releaseFiles(version: string) {
  const bundle = bundleName(version);
  const native = (Object.keys(TARGETS) as Target[]).flatMap((target) => {
    const name = packageName(version, target);
    return [name, `${name}.sha256`];
  });
  const dmg = `lazyagents_${version}_universal.dmg`;
  const exe = windowsName(version);
  return {
    server: [...native, "native.json", "native.json.sig", "install.sh", "docker-compose.yml", "update-native.sh"],
    macos: [dmg, `${dmg}.sha256`, bundle, `${bundle}.sig`],
    windows: [exe, `${exe}.sha256`, `${exe}.sig`],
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

function groupOf(files: ReturnType<typeof releaseFiles>, name: string) {
  return (Object.keys(files) as (keyof typeof files)[]).find((group) => files[group].includes(name)) ?? "server";
}

export function verifyUploaded(
  dir: string,
  version: string,
  assets: { name: string; digest: string; size: number; state: string }[],
) {
  const files = releaseFiles(version);
  sameFiles(
    assets.map((asset) => asset.name),
    [...files.server, ...files.macos, ...files.windows],
  );
  for (const { name, digest, size, state } of assets) {
    const data = readFileSync(join(dir, groupOf(files, name), name));
    if (
      state !== "uploaded" ||
      size !== data.length ||
      digest !== `sha256:${createHash("sha256").update(data).digest("hex")}`
    ) {
      throw new Error("Uploaded release asset differs from the verified candidate");
    }
  }
}

export function checkCandidate(dir: string, version: string, group: "server" | "macos" | "windows") {
  const expected = releaseFiles(version)[group].filter((name) => !name.endsWith(".sig"));
  const paths = checkedPaths(dir, expected);
  const read = (name: string) => readFileSync(join(dir, name));
  const checksum = (name: string) => {
    const data = read(name);
    const sha256 = createHash("sha256").update(data).digest("hex");
    if (read(`${name}.sha256`).toString().trim() !== `${sha256}  ${name}`) throw new Error("Invalid checksum");
    return { sha256, size: data.length };
  };
  if (group === "server") {
    const manifest = JSON.parse(read("native.json").toString()) as NativeManifest;
    if (manifest.version !== version) throw new Error("Wrong manifest version");
    sameFiles(Object.keys(manifest.files), Object.keys(TARGETS));
    for (const target of Object.keys(TARGETS) as Target[]) {
      const name = packageName(version, target);
      const { size, sha256 } = checksum(name);
      const file = manifest.files[target];
      if (file?.name !== name || file.size !== size || file.sha256 !== sha256) throw new Error("Wrong native package");
    }
    for (const file of ["install.sh", "docker-compose.yml", "update-native.sh"]) {
      const src = file === "update-native.sh" ? `scripts/fork/${file}` : file;
      if (!read(file).equals(readFileSync(join(import.meta.dir, "../..", src)))) throw new Error("Wrong installer");
    }
  } else if (group === "windows") {
    checksum(windowsName(version));
  } else {
    checksum(`lazyagents_${version}_universal.dmg`);
  }
  return paths;
}

if (import.meta.main) {
  const [mode, version, path] = process.argv.slice(2);
  if (!version || !path) throw new Error("Expected a release group, version and path");
  const files = releaseFiles(version);
  if (mode === "uploaded") {
    verifyUploaded(".", version, JSON.parse(readFileSync(path, "utf8")).assets);
    console.log(releaseNotes(version));
  } else if (mode === "unsigned-macos" || mode === "unsigned-server" || mode === "unsigned-windows") {
    checkCandidate(path, version, mode.slice("unsigned-".length) as "server" | "macos" | "windows");
  } else if (mode === "macos" || mode === "server" || mode === "windows") {
    console.log(checkedPaths(path, files[mode]).join("\n"));
  } else {
    throw new Error("Unknown release group");
  }
}
