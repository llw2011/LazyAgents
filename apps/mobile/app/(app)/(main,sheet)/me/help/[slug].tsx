import { useLocalSearchParams } from "expo-router";
import { HelpDocPage } from "@/features/me/HelpPages";

/** A help page, pushed from Help center or from a link in another page. */
export default function HelpPageRoute() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <HelpDocPage slug={slug ?? ""} />;
}
