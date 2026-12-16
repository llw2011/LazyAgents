import { MACHINE_PROTOCOL_VERSION } from "@agenteschat/adapters/machine-protocol";
import { instanceQuery, useAuthConfig, useMachines, useServerUpdates } from "@agenteschat/client";
import { PUBLIC_SOURCE_URL, selfHosted } from "@agenteschat/client/lib/about";
import { can } from "@agenteschat/client/lib/permissions";
import { runnersAhead, serverUpdate } from "@agenteschat/client/lib/server-release";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/api/context";
import { useOrg } from "@/components/org-context";

/**
 * A self-hosted server's newer release, for who configures the workspace: the installation owner's release list from Server updates. `ahead`: the workspace's computers whose runner is newer than this server, which the web app,
 * built with the server, tells by its own machine protocol.
 */
export function useServerUpdate() {
  const { org } = useOrg();
  const server = useAuthConfig().data;
  const admin = can(org, "configure") && selfHosted(server);
  const api = useApi();
  const instance = useQuery({ ...instanceQuery(api), enabled: admin });
  const releases = useServerUpdates(admin);
  const first = releases.data?.releases[0];
  const latest = first
    ? { version: first.version, url: PUBLIC_SOURCE_URL + "/releases/tag/v" + encodeURIComponent(first.version) }
    : null;
  const machines = useMachines(org.id, admin);
  return {
    admin,
    version: instance.data?.version,
    latest: admin ? latest : null,
    update: admin ? serverUpdate(instance.data?.version, latest) : null,
    ahead: admin ? runnersAhead(machines.data ?? [], MACHINE_PROTOCOL_VERSION) : 0,
  };
}
