import type { Meta, StoryObj } from "@storybook/react-vite";
import { screen } from "../app";
import { out } from "../onboarding/setup";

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
