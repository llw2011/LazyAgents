import {
  FORK_CHANGES,
  FORK_PARTS,
  type ForkChanges,
  type ForkPart,
  forkWords,
  helpLinkTarget,
  isForkPart,
  LOCAL_HELP_PAGES,
  notMergedByReason,
  releaseHeading,
} from "@agenteschat/client/lib/local-help";
import { type HelpBlock, type HelpSlug, helpDocument, helpInline, isHelpSlug } from "@agenteschat/i18n/help";
import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { GroupedFooter, GroupedHeader, GroupedList, GroupedRow, Text } from "@/ui";
import { router } from "@/ui/navigation";
import { fonts } from "@/ui/theme";
import { openPage } from "../ai/parts";
import { useColors } from "../shared/hooks";
import { forkPartHref, helpPageHref } from "./help-logic";
import { Page } from "./parts";

const pushScreen = (href: string) => router.push(href as never);

function followLink(href: string) {
  const to = helpLinkTarget(href);
  if (to.kind === "page") pushScreen(helpPageHref(to.slug));
  else if (to.kind === "web") openPage(to.href);
}

/** Help center: the help pages the app ships, in the app's language (English where a page has no translation). */
export function HelpIndexPage() {
  const { t, i18n } = useTranslation();
  return (
    <Page title={t("mobile.me.helpCenter")}>
      <View style={styles.gap} />
      <GroupedList>
        {LOCAL_HELP_PAGES.map((slug) => {
          const doc = helpDocument(slug, i18n.language);
          return (
            <GroupedRow
              key={slug}
              label={doc.title}
              sub={doc.summary}
              chevron
              onPress={() => pushScreen(helpPageHref(slug))}
            />
          );
        })}
      </GroupedList>
    </Page>
  );
}

/** One line of a help page: its bold, code and links (`helpInline`); a link to another page opens it here. */
function Inline({ line }: { line: string }) {
  const c = useColors();
  return (
    <>
      {helpInline(line).map((part, i) => {
        const key = `${i}:${part.text}`;
        if (part.kind === "bold")
          return (
            <Text key={key} style={styles.bold}>
              {part.text}
            </Text>
          );
        if (part.kind === "code")
          return (
            <Text key={key} style={[styles.code, { backgroundColor: c.surfaceSunken }]}>
              {part.text}
            </Text>
          );
        if (part.kind === "link") {
          const href = part.href;
          return helpLinkTarget(href).kind === "none" ? (
            <Fragment key={key}>{part.text}</Fragment>
          ) : (
            <Text key={key} accessibilityRole="link" style={styles.link} onPress={() => followLink(href)}>
              {part.text}
            </Text>
          );
        }
        return <Fragment key={key}>{part.text}</Fragment>;
      })}
    </>
  );
}

function Block({ block }: { block: HelpBlock }) {
  const c = useColors();
  if (typeof block === "string")
    return (
      <Text variant="body" style={styles.para}>
        <Inline line={block} />
      </Text>
    );
  if ("list" in block)
    return (
      <View style={styles.para}>
        {block.list.map((item) => (
          <View key={item} style={styles.item}>
            <Text variant="body">•</Text>
            <Text variant="body" style={styles.itemText}>
              <Inline line={item} />
            </Text>
          </View>
        ))}
      </View>
    );
  return (
    <View style={[styles.codeBlock, { backgroundColor: c.surfaceSunken }]}>
      <Text variant="footnote" tone="ink" style={styles.mono} selectable>
        {block.code}
      </Text>
    </View>
  );
}

/** A card of words on the page's gray, whole: nothing in it is cut to one line. */
function Sheet({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[styles.sheet, { backgroundColor: c.surface }]}>{children}</View>;
}

/** A help page, read in the app. */
export function HelpDocPage({ slug }: { slug: string }) {
  const { t, i18n } = useTranslation();
  if (!isHelpSlug(slug)) return <Page title={t("mobile.me.helpCenter")} />;
  const doc = helpDocument(slug as HelpSlug, i18n.language);
  return (
    <Page title={doc.title}>
      <Sheet>
        <Text variant="callout" tone="muted" style={styles.para}>
          <Inline line={doc.summary} />
        </Text>
        {doc.sections.map((section) => (
          <View key={section.id} style={styles.section}>
            <Text variant="title3" style={styles.heading}>
              {section.heading}
            </Text>
            {section.blocks.map((block) => (
              <Block key={typeof block === "string" ? block : JSON.stringify(block)} block={block} />
            ))}
          </View>
        ))}
      </Sheet>
    </Page>
  );
}

const CHANGES = FORK_CHANGES;
const FORK = CHANGES.fork;

const PART_LABEL: Record<ForkPart, keyof ForkChanges["fork"]["labels"]> = {
  differences: "differences",
  dropped: "dropped",
  "not-merged": "notMerged",
};

const PART_COUNT: Record<ForkPart, number> = {
  differences: FORK.differences.length,
  dropped: FORK.dropped.length,
  "not-merged": FORK.notMerged.length,
};

/**
 * What's new: first how this fork parts from upstream (`scripts/fork/upstream.json`), then its own releases and the
 * changes each brought, from its history (`scripts/fork/whats-new.ts`).
 */
export function WhatsNewPage() {
  const { t, i18n } = useTranslation();
  const say = (w: { zh: string; en: string }) => forkWords(w, i18n.language);
  return (
    <Page title={t("mobile.me.whatsNew")}>
      <GroupedHeader>{say(FORK.labels.section)}</GroupedHeader>
      <GroupedList>
        {FORK_PARTS.map((part) => (
          <GroupedRow
            key={part}
            label={say(FORK.labels[PART_LABEL[part]])}
            value={String(PART_COUNT[part])}
            chevron
            onPress={() => pushScreen(forkPartHref(part))}
          />
        ))}
      </GroupedList>
      <GroupedFooter>
        {`${say(FORK.labels.synced)}: ${FORK.synced.label} (${FORK.synced.sha}, ${FORK.synced.date})`}
      </GroupedFooter>
      {CHANGES.releases.map((release) => (
        <View key={releaseHeading(release)}>
          <GroupedHeader>{releaseHeading(release)}</GroupedHeader>
          <Sheet>
            {release.changes.map((change) => (
              <View key={`${change.date}:${change.kind}:${change.text}`} style={styles.para}>
                <Text variant="body">{change.text}</Text>
                <Text variant="footnote">{[change.kind, change.scope, change.date].filter(Boolean).join(" · ")}</Text>
              </View>
            ))}
            {release.note ? (
              <Text variant="footnote" tone="muted">
                {release.note}
              </Text>
            ) : null}
          </Sheet>
        </View>
      ))}
    </Page>
  );
}

/** One part of "Fork from upstream": how it differs, what it leaves out and why, or the commits not merged. */
export function ForkPartPage({ part }: { part: string }) {
  const { t, i18n } = useTranslation();
  const say = (w: { zh: string; en: string }) => forkWords(w, i18n.language);
  if (!isForkPart(part)) return <Page title={t("mobile.me.whatsNew")} />;
  const title = say(FORK.labels[PART_LABEL[part]]);
  if (part === "differences")
    return (
      <Page title={title}>
        <Sheet>
          {FORK.differences.map((d) => (
            <View key={d.title.en} style={styles.para}>
              <Text variant="title3" style={styles.heading}>
                {say(d.title)}
              </Text>
              <Text variant="body">{say(d.text)}</Text>
            </View>
          ))}
        </Sheet>
      </Page>
    );
  if (part === "dropped")
    return (
      <Page title={title}>
        <Sheet>
          {FORK.dropped.map((d) => (
            <View key={d.what.en} style={styles.para}>
              <Text variant="title3" style={styles.heading}>
                {say(d.what)}
              </Text>
              <Text variant="body">{say(d.why)}</Text>
            </View>
          ))}
        </Sheet>
      </Page>
    );
  return (
    <Page title={title}>
      <Sheet>
        <Text variant="body" style={styles.para}>
          {say(FORK.labels.notMergedNote)}
        </Text>
        <Text variant="footnote">
          {`${say(FORK.labels.synced)}: ${FORK.synced.label} (${FORK.synced.sha})\n${say(FORK.labels.checked)}: ${FORK.checked.sha} (${FORK.checked.date})`}
        </Text>
      </Sheet>
      {notMergedByReason(FORK).map((group) => (
        <View key={group.why.en}>
          <GroupedHeader>{`${say(FORK.plans[group.plan])} · ${group.commits.length}`}</GroupedHeader>
          <Sheet>
            <Text variant="callout" style={[styles.para, styles.bold]}>
              {say(group.why)}
            </Text>
            {group.commits.map((n) => (
              <View key={n.sha} style={styles.para}>
                <Text variant="body">{n.subject}</Text>
                {n.note ? <Text variant="footnote">{say(n.note)}</Text> : null}
                <Text variant="footnote" style={styles.mono}>
                  {`${n.sha} · ${n.date} · ${n.release ? `${say(FORK.labels.released)} ${n.release}` : say(FORK.labels.unreleased)}`}
                </Text>
              </View>
            ))}
          </Sheet>
        </View>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  gap: { height: 14 },
  sheet: { marginHorizontal: 16, marginTop: 12, borderRadius: 12, padding: 16 },
  section: { marginTop: 12 },
  heading: { marginBottom: 8 },
  para: { marginBottom: 12 },
  item: { flexDirection: "row", gap: 8, marginBottom: 4 },
  itemText: { flex: 1 },
  bold: { fontWeight: "600" },
  code: { fontFamily: fonts.mono },
  mono: { fontFamily: fonts.mono },
  codeBlock: { borderRadius: 8, padding: 12, marginBottom: 12 },
  link: { textDecorationLine: "underline" },
});
