import { type ServerPlace, serverPlace } from "@agenteschat/client/lib/server";
import { useQuery } from "@tanstack/react-query";
import { inDesktopApp, thisMac } from "@/lib/desktop";

/** Where this page's workspace lives (`serverPlace`); null in the desktop app until it said whether it runs it. */
export function useServerPlace(): ServerPlace | null {
  const desktop = inDesktopApp();
  // The same query as the workspace menu's: whether the app runs this server here.
  const mac = useQuery({
    queryKey: ["desktop", "thisMac"],
    queryFn: () => thisMac.status(),
    enabled: desktop,
    staleTime: 60_000,
  });
  if (desktop && mac.isPending) return null;
  return serverPlace(mac.data?.local === true);
}
