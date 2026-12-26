import { createFileRoute } from "@tanstack/react-router";
import { HelpDocPage } from "@/pages/HelpPages";

/** One help page, public: `/help/memory#folders` (the old links on this server's own address land here). */
export const Route = createFileRoute("/help/$slug")({
  component: function Help() {
    return <HelpDocPage slug={Route.useParams().slug} />;
  },
});
