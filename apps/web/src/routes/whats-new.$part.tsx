import { createFileRoute } from "@tanstack/react-router";
import { ForkPartPage } from "@/pages/HelpPages";

/** One part of "Fork from upstream", public: `differences`, `dropped` or `not-merged`. */
export const Route = createFileRoute("/whats-new/$part")({
  component: function ForkPart() {
    return <ForkPartPage part={Route.useParams().part} />;
  },
});
