import { useLocalSearchParams } from "expo-router";
import { ForkPartPage } from "@/features/me/HelpPages";

/** A part of What's new's "Fork from upstream": how it differs, what it leaves out, the commits not merged. */
export default function ForkPartRoute() {
  const { part } = useLocalSearchParams<{ part: string }>();
  return <ForkPartPage part={part ?? ""} />;
}
