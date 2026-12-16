/**
 * Checks a minisign signature the way `tauri signer sign` writes one, with Bun alone (no minisign installed): the
 * updater's public key (`plugins.updater.pubkey`, base64 of the `.pub` file) and the `.sig` (base64 of the signature
 * file, or the file itself). Legacy (`Ed`) and pre-hashed (`ED`, BLAKE2b-512) signatures, and the trusted comment's
 * global signature. scripts/fork/update-native.sh carries the same code; minisign-verify.test.ts keeps them equal.
 *
 *   bun scripts/fork/minisign-verify.ts <pubkey-base64> <file> <file.sig>   exit 0: good signature
 */
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";

// --- minisign-verify: begin (copied into update-native.sh) ---
const unwrap = (text: string): string => {
  const t = text.trim();
  if (t.startsWith("untrusted comment:")) return t;
  const decoded = Buffer.from(t, "base64").toString("utf8");
  if (!decoded.startsWith("untrusted comment:")) throw new Error("not a minisign file");
  return decoded;
};
const ed25519 = (raw: Buffer) =>
  createPublicKey({
    key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), raw]),
    format: "der",
    type: "spki",
  });

export function minisignVerify(pubkeyText: string, data: Uint8Array, sigText: string): boolean {
  const pubLines = unwrap(pubkeyText).split(/\r?\n/);
  const pk = Buffer.from(pubLines[1] ?? "", "base64");
  if (pk.length !== 42 || pk.subarray(0, 2).toString() !== "Ed") return false;
  const lines = unwrap(sigText).split(/\r?\n/);
  const sig = Buffer.from(lines[1] ?? "", "base64");
  if (sig.length !== 74) return false;
  const alg = sig.subarray(0, 2).toString();
  if (alg !== "Ed" && alg !== "ED") return false;
  if (!sig.subarray(2, 10).equals(pk.subarray(2, 10))) return false;
  const key = ed25519(pk.subarray(10));
  const message = alg === "ED" ? createHash("blake2b512").update(data).digest() : Buffer.from(data);
  if (!verify(null, message, key, sig.subarray(10))) return false;
  const trusted = (lines[2] ?? "").replace(/^trusted comment: /, "");
  const global = Buffer.from(lines[3] ?? "", "base64");
  return verify(null, Buffer.concat([sig.subarray(10), Buffer.from(trusted)]), key, global);
}
// --- minisign-verify: end ---

if (import.meta.main) {
  const [pub, file, sig] = process.argv.slice(2);
  if (!pub || !file || !sig) {
    console.error("Usage: bun minisign-verify.ts <pubkey-base64> <file> <file.sig>");
    process.exit(2);
  }
  process.exit(minisignVerify(pub, readFileSync(file), readFileSync(sig, "utf8")) ? 0 : 1);
}
