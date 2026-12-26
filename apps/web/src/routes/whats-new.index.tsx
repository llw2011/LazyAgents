import { createFileRoute } from "@tanstack/react-router";
import { WhatsNewPage } from "@/pages/HelpPages";

/** What's new, public: this fork's releases and how it parts from upstream (`HelpPages`). */
export const Route = createFileRoute("/whats-new/")({ component: () => <WhatsNewPage /> });
