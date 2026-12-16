import { inContainer } from "@agenteschat/adapters/host-stats";
import type { Config } from "@agenteschat/config";

/** How this server was installed: `INSTALL_MODE`, else `docker` inside a container, else `native`. */
export const installMode = (config: Pick<Config, "INSTALL_MODE">, container = inContainer()) =>
  config.INSTALL_MODE ?? (container ? "docker" : "native");
