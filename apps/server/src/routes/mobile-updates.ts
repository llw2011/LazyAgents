import { realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { OpenAPIHono } from "@hono/zod-openapi";

const CHANNEL = /^[a-z][a-z0-9-]{0,31}$/;
const RUNTIME = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/;
const ASSET = /^[a-f0-9]{64}\.(?:hbc|js|png|jpg|jpeg|webp|gif|ttf|otf|woff|woff2|mp3|mp4|json|xml|bin)$/;
const MIME: Record<string, string> = {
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
};

/** Only published files inside the configured directory; symlinks cannot expose another directory. */
async function publishedFile(root: string, ...parts: string[]) {
  const base = await realpath(root);
  const path = await realpath(resolve(base, ...parts));
  if (!path.startsWith(base + sep)) throw new Error("Outside update directory");
  return Bun.file(path);
}

/** ADR 0195: public, pre-signed updates. Publishing uses filesystem access, never a public write endpoint. */
export function registerMobileUpdatesRoutes(api: OpenAPIHono, directory?: string) {
  api.get("/mobile-updates/manifest", async (c) => {
    c.header("cache-control", "private, no-store");
    c.header("expo-protocol-version", "1");
    c.header("expo-sfv-version", "0");
    c.header("vary", "expo-runtime-version, expo-platform, expo-channel-name, accept");
    if (c.req.header("expo-protocol-version") !== "1") return c.body(null, 406);
    const platform = c.req.header("expo-platform");
    const runtime = c.req.header("expo-runtime-version") ?? "";
    const channel = c.req.header("expo-channel-name") ?? "";
    if (platform !== "android" || !RUNTIME.test(runtime) || !CHANNEL.test(channel)) return c.body(null, 400);
    // expo-updates accepts all three formats. Honor explicit q=0 and unsupported response formats too.
    const accepts = (c.req.header("accept") ?? "*/*").split(",").filter((v) => !/;\s*q=0(?:\.0*)?\s*$/.test(v));
    const acceptsType = (type: string) => accepts.some((v) => [type, "*/*"].includes(v.split(";")[0]?.trim() ?? ""));
    const noUpdate = () => c.body(null, acceptsType("multipart/mixed") ? 204 : 406);
    if (!directory) return noUpdate();
    let release: { manifest: string; signature: string };
    try {
      release = await (await publishedFile(directory, "channels", channel, `${runtime}.json`)).json();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return noUpdate();
      return c.body(null, 503);
    }
    try {
      const manifest = JSON.parse(release.manifest);
      if (
        manifest.runtimeVersion !== runtime ||
        manifest.metadata?.channel !== channel ||
        manifest.metadata?.platform !== platform ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(release.signature)
      ) {
        return c.body(null, 503);
      }
      c.header("expo-manifest-filters", `channel="${channel}", platform="android"`);
      c.header("expo-server-defined-headers", "");
      const signature = `sig="${release.signature}", keyid="lazyagents-2026", alg="rsa-v1_5-sha256"`;
      // Return the original signed bytes. A JSON reserialization would invalidate the signature.
      if (acceptsType("application/expo+json") || acceptsType("application/json")) {
        c.header("expo-signature", signature);
        c.header("content-type", acceptsType("application/expo+json") ? "application/expo+json" : "application/json");
        return c.body(release.manifest);
      }
      if (!acceptsType("multipart/mixed")) return c.body(null, 406);
      const boundary = `lazyagents-${crypto.randomUUID()}`;
      c.header("content-type", `multipart/mixed; boundary="${boundary}"`);
      return c.body(
        `--${boundary}\r\ncontent-disposition: form-data; name="manifest"\r\ncontent-type: application/json\r\nexpo-signature: ${signature}\r\n\r\n${release.manifest}\r\n--${boundary}--\r\n`,
      );
    } catch {
      return c.body(null, 503);
    }
  });

  api.get("/mobile-updates/assets/:name", async (c) => {
    const name = c.req.param("name");
    if (!directory || !ASSET.test(name)) return c.body(null, 404);
    try {
      const file = await publishedFile(directory, "assets", name);
      if (!(await file.exists())) return c.body(null, 404);
      return new Response(file, {
        headers: {
          "content-type": MIME[name.split(".").at(-1) ?? ""] ?? "application/octet-stream",
          "cache-control": "public, max-age=31536000, immutable",
          "x-content-type-options": "nosniff",
          etag: `"${name.split(".")[0]}"`,
        },
      });
    } catch {
      return c.body(null, 404);
    }
  });
}
