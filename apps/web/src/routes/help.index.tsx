import { createFileRoute } from "@tanstack/react-router";
import { HelpIndexPage } from "@/pages/HelpPages";

/** The Help center, public: the help pages the app ships, read here (`HelpPages`). */
export const Route = createFileRoute("/help/")({ component: HelpIndexPage });
