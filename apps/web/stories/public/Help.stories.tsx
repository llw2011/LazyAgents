import type { Meta, StoryObj } from "@storybook/react-vite";
import { openHelp } from "@/lib/help-dialog";
import { ORG_ID, screen } from "../app";
import { out } from "../onboarding/setup";
import { dialogOpen } from "../plays";

const meta = {
  title: "Web/Public/Help center and What's new",
  parameters: { layout: "fullscreen", covers: { route: "/help/" } },
} satisfies Meta;
export default meta;

/** The Help center, read signed out: the pages the app ships. */
export const HelpCenter: StoryObj = screen("/help", { state: out() });

/** One help page, with its sections. */
export const HelpPage: StoryObj = {
  ...screen("/help/memory", { state: out() }),
  parameters: { covers: { route: "/help/$slug" } },
  tags: ["long-text"],
};

/** What's new: how this fork parts from upstream, then its releases and their changes. */
export const WhatsNew: StoryObj = {
  ...screen("/whats-new", { state: out() }),
  parameters: { covers: { route: "/whats-new/" } },
  tags: ["long-text"],
};

/** One part of "Fork from upstream": the upstream commits not merged, by plan. */
export const NotMerged: StoryObj = {
  ...screen("/whats-new/not-merged", { state: out() }),
  parameters: { covers: { route: "/whats-new/$part" } },
};

const HOME = `/org/${ORG_ID}/home`;
const inDialog = (route: string) => ({ covers: { route, files: ["components/HelpDialog.tsx"] } });

/** Help › Help center, over the workspace: the list of pages, the page under it still there. */
export const HelpCenterDialog: StoryObj = {
  ...screen(HOME, {
    play: async () => {
      openHelp({ kind: "index" });
      await dialogOpen("Help center");
    },
  }),
  parameters: inDialog("/org/$orgId/home"),
};

/** A help page inside the dialog, with Back to the list. */
export const HelpPageDialog: StoryObj = {
  ...screen(HOME, {
    play: async () => {
      openHelp({ kind: "doc", slug: "memory" });
      await dialogOpen();
    },
  }),
  parameters: inDialog("/org/$orgId/home"),
  tags: ["long-text"],
};

/** Help › What's new, over the workspace. */
export const WhatsNewDialog: StoryObj = {
  ...screen(HOME, {
    play: async () => {
      openHelp({ kind: "news" });
      await dialogOpen("What's new");
    },
  }),
  parameters: inDialog("/org/$orgId/home"),
  tags: ["long-text"],
};
