import { expect, test } from "bun:test";
import { helpDocument } from "@agenteschat/i18n/help";
import { LOCALE_CODES } from "@agenteschat/i18n/locale";
import { phoneStores } from "../src/lib/phone-apps";

test("no store is offered: the Android app is LazyAgents' own APK, never upstream's Google Play app", () => {
  expect(phoneStores()).toEqual([]);
});

test("the help says where to get them, in every language, with the same links", () => {
  for (const locale of LOCALE_CODES) {
    const page = JSON.stringify(helpDocument("overview", locale));
    for (const { href } of phoneStores())
      expect({ locale, has: page.includes(`](${href})`) }).toEqual({ locale, has: true });
  }
});
