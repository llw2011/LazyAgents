/**
 * Where the self-hosting guide (SELF_HOSTING.md) is read: on the server itself, at this path (`guide.ts` in the
 * server), because this fork's repository is private. A link to it is the server's address and this path.
 */
export const GUIDE_PATH = "/docs/self-hosting";

/**
 * The guide on `server` (an address, with or without a trailing slash), at a section (`#computers`, `#data`…).
 * Without a server it is the path alone, which is right on the server's own pages.
 */
export function guideUrl(server?: string | null, section?: string): string {
  let end = server?.length ?? 0;
  while (end > 0 && server?.charAt(end - 1) === "/") end--;
  return `${server?.slice(0, end) ?? ""}${GUIDE_PATH}${section ? `#${section}` : ""}`;
}
