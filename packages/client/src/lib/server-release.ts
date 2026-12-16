import { isNewer } from "./versions";

export interface ServerRelease {
  version: string;
  url: string;
}

/** The release to update to: newer than the server's `version`; null when it runs the newest (or ahead of it). */
export const serverUpdate = (version: string | undefined, latest: ServerRelease | null | undefined) =>
  version && latest && isNewer(latest.version, version) ? latest : null;

/**
 * Computers whose runner speaks a newer machine protocol than this server (`serverProtocol`): they keep working, and
 * what is new in them waits for the server's update.
 */
export const runnersAhead = (machines: readonly { protocol?: number }[], serverProtocol: number) =>
  machines.filter((m) => (m.protocol ?? 0) > serverProtocol).length;
