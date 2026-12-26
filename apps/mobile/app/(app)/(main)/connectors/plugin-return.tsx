import { PluginSignInReturn } from "@/features/connectors/PluginReturn";

/** `lazyagents://connectors/plugin-return?state=…&code=…`: X's sign-in for a plugin, back to the app by its link. */
export default function PluginReturnRoute() {
  return <PluginSignInReturn />;
}
