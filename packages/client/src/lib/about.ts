import type { AuthConfig } from "../api/types";

/**
 * The About screen's links (AGPL-3.0's Appropriate Legal Notices and the attribution its section 7(b) term asks for,
 * see NOTICE). The same on every server: there is no setting that hides them.
 */
export const LICENSE_URL = "https://www.gnu.org/licenses/agpl-3.0.html";

/** Mirror of `SOURCE_URL`'s default (packages/config/src/schema.ts), for a server too old to send `sourceUrl`. */
export const PUBLIC_SOURCE_URL = "https://github.com/llw2011/LazyAgents";

/**
 * The modification notice AGPL-3.0 section 5(a) asks of a modified version (FORK.md): shown under the attribution,
 * which stays as NOTICE requires. Not translated: it names the fork and its changes.
 */
export const FORK_NOTICE =
  "LazyAgents is a modified version (a fork) of agentes.chat, maintained by llw2011 since November 2026, and not affiliated with or endorsed by AGENTESCHAT, LLC: telemetry, the feedback relay and the push relay removed; updates from this fork's own releases.";

/** A self-hosted server (every LazyAgents server is), once the server's config arrived. */
export const selfHosted = (server: AuthConfig | undefined) => server !== undefined;

/** Whether the About screen shows: on every server, for everyone, once its config arrived. */
export const showsAbout = selfHosted;
