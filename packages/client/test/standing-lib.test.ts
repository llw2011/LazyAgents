import { describe, expect, test } from "bun:test";
import type { TFunction } from "i18next";
import type { AppNotification } from "../src/api/types";
import { ACCOUNT_BLOCKED, holdText, restrictionLine, suspendedText } from "../src/lib/errors";
import { restrictionOf, workspaceHeadline } from "../src/lib/notifications";
import { endSentence } from "../src/lib/text";

/** The key and its values, so a test sees which words were picked (the words themselves: packages/i18n). */
const t = ((key: string, o?: Record<string, unknown>) =>
  o && Object.keys(o).length > 0 ? `${key} ${JSON.stringify(o)}` : key) as unknown as TFunction;

describe("a restriction's line: the words it always had", () => {
  test("every restriction, whatever kind or reason it carries", () => {
    expect(restrictionLine(t, "org.paused", { reason: "review" })).toBe('standing.onHold {"reason":"review"}');
    expect(restrictionLine(t, "org.paused", { reason: "review.fraud" })).toBe(
      'standing.onHold {"reason":"review.fraud"}',
    );
    expect(restrictionLine(t, "org.paused", { reason: "Terms 5: phishing" })).toBe(
      'standing.onHold {"reason":"Terms 5: phishing"}',
    );
    expect(restrictionLine(t, "org.suspended", { reason: "spam" })).toBe('standing.suspendedFor {"reason":"spam"}');
    expect(restrictionLine(t, "agent.paused", { kind: "network" })).toBe("standing.agentPaused");
    expect(restrictionLine(t, ACCOUNT_BLOCKED, { kind: "abuse" })).toBe("auth.accountBlocked");
    expect(restrictionLine(t, ACCOUNT_BLOCKED, null)).toBe("auth.accountBlocked");
    expect(restrictionLine(t, "org.create_refused", undefined)).toBe("standing.createRefused");
    expect(restrictionLine(t, "budget_exceeded", {})).toBeNull();
    expect(restrictionLine(t, "drive.link_ended", { reason: "Copyright" })).toBe(
      'publicLink.ended {"reason":"Copyright"}',
    );
    expect(restrictionLine(t, "drive.link_ended", {})).toBe("publicLink.unavailable");
    expect(restrictionLine(t, "org.agents_paused", {})).toBe("standing.agentsPaused");
  });

  test("an ended plan's hold is a billing matter: its own words", () => {
    expect(restrictionLine(t, "org.paused", { reason: "ended" })).toBe("standing.billing.ended");
    expect(holdText(t, { state: "hold", reason: "ended" })).toBe("standing.billing.ended");
  });

  test("the suspended screen: why when told", () => {
    expect(suspendedText(t, { reason: "spam" })).toBe('standing.suspendedFor {"reason":"spam"}');
    expect(suspendedText(t, { reason: null })).toBe("standing.screen.text");
    expect(suspendedText(t, undefined)).toBe("standing.screen.text");
  });
});

describe("a restriction's notice in the inbox reads as the restriction itself", () => {
  const notice = (latest: AppNotification["latest"]) => ({ kind: "org_standing" as const, latest });

  test("a held agent: its headline names the agent, and it reads the hold's line", () => {
    const held = notice({ statusTo: "agent_hold", holdKind: "network" });
    expect(workspaceHeadline(held)).toBe("standing.notification.agentHold");
    expect(restrictionOf(held)).toEqual({ code: "agent.paused", facts: { kind: "network" } });
    const r = restrictionOf(held);
    expect(r && restrictionLine(t, r.code, r.facts)).toBe("standing.agentPaused");
    expect(workspaceHeadline(notice({ statusTo: "hold" }))).toBe("standing.notification.hold");
  });

  test("the workspace's own notices keep their own text", () => {
    for (const latest of [
      { statusTo: "active", text: "reactivated" },
      { statusTo: "hold" },
      { statusTo: "hold", text: "review" },
    ])
      expect(restrictionOf(notice(latest))).toBeNull();
    expect(restrictionOf({ kind: "mention", latest: { statusTo: "agent_hold", text: "x" } })).toBeNull();
  });
});

test("a sentence gets its full stop once", () => {
  expect(endSentence("Terms 5: phishing")).toBe("Terms 5: phishing.");
  for (const done of ["Paused.", "Why?", "Stop!", "Wait…"]) expect(endSentence(done)).toBe(done);
});
