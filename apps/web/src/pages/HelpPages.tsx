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
import { type HelpBlock, helpDocument, helpInline, isHelpSlug } from "@agenteschat/i18n/help";
import { Logo } from "@agenteschat/ui";
import { Link, notFound } from "@tanstack/react-router";
import { Fragment, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useDocumentTitle } from "@/lib/desktop";
import "./help.css";

/**
 * The Help center and What's new, read in the app (`/help`, `/help/<page>`, `/whats-new`, `/whats-new/<part>`): public
 * pages, so a link from the desktop app or a shared one opens them signed out. They hold the help pages the app ships
 * (`packages/i18n/src/help`) and this fork's own changes (`packages/client/src/lib/fork-changes.json`): no site opens.
 * The phone's twin is `apps/mobile/src/features/me/HelpPages.tsx`.
 */
function Frame({ title, back, children }: { title: string; back?: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();
  useDocumentTitle(`${title} · LazyAgents`);
  return (
    <div className="help">
      <header className="help__bar">
        <Link to="/" aria-label={t("legal.home")}>
          <Logo size={24} />
        </Link>
        {back}
      </header>
      <main className="page page--narrow">
        <h1 className="page-title">{title}</h1>
        {children}
      </main>
    </div>
  );
}

const BackToCenter = () => {
  const { t } = useTranslation();
  return (
    <Link to="/help" className="help__back">
      {t("help.center")}
    </Link>
  );
};

const BackToNews = () => {
  const { t } = useTranslation();
  return (
    <Link to="/whats-new" className="help__back">
      {t("help.whatsNew")}
    </Link>
  );
};

/** Help center: the help pages the app ships, in the app's language (English where a page has no translation). */
export function HelpIndexPage() {
  const { t, i18n } = useTranslation();
  return (
    <Frame title={t("help.center")}>
      <ul className="help__list">
        {LOCAL_HELP_PAGES.map((slug) => {
          const doc = helpDocument(slug, i18n.language);
          return (
            <li key={slug}>
              <Link to="/help/$slug" params={{ slug }} className="help__item">
                <span className="help__item-title">{doc.title}</span>
                <span className="help__item-sub">{doc.summary}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Frame>
  );
}

/** One line of a help page: its bold, code and links (`helpInline`); a link to another page stays in the app. */
function Inline({ line }: { line: string }) {
  return (
    <>
      {helpInline(line).map((part, i) => {
        const key = `${i}:${part.text}`;
        if (part.kind === "bold") return <strong key={key}>{part.text}</strong>;
        if (part.kind === "code") return <code key={key}>{part.text}</code>;
        if (part.kind === "link") {
          const to = helpLinkTarget(part.href);
          if (to.kind === "page")
            return (
              <Link key={key} to="/help/$slug" params={{ slug: to.slug }} hash={to.section} className="ac-link">
                {part.text}
              </Link>
            );
          if (to.kind === "web")
            return (
              <a key={key} href={to.href} target="_blank" rel="noopener noreferrer" className="ac-link">
                {part.text}
              </a>
            );
        }
        return <Fragment key={key}>{part.text}</Fragment>;
      })}
    </>
  );
}

function Block({ block }: { block: HelpBlock }) {
  if (typeof block === "string")
    return (
      <p>
        <Inline line={block} />
      </p>
    );
  if ("list" in block)
    return (
      <ul>
        {block.list.map((item) => (
          <li key={item}>
            <Inline line={item} />
          </li>
        ))}
      </ul>
    );
  return (
    <pre className="help__code">
      <code>{block.code}</code>
    </pre>
  );
}

/** A help page, read in the app. */
export function HelpDocPage({ slug }: { slug: string }) {
  const { i18n } = useTranslation();
  if (!isHelpSlug(slug)) throw notFound();
  const doc = helpDocument(slug, i18n.language);
  return (
    <Frame title={doc.title} back={<BackToCenter />}>
      <p className="page-sub">
        <Inline line={doc.summary} />
      </p>
      <article className="md help__doc">
        {doc.sections.map((section) => (
          <Fragment key={section.id}>
            <h2 id={section.id}>{section.heading}</h2>
            {section.blocks.map((block) => (
              <Block key={typeof block === "string" ? block : JSON.stringify(block)} block={block} />
            ))}
          </Fragment>
        ))}
      </article>
    </Frame>
  );
}

const PART_LABEL: Record<ForkPart, keyof ForkChanges["fork"]["labels"]> = {
  differences: "differences",
  dropped: "dropped",
  "not-merged": "notMerged",
};

/**
 * What's new: first how this fork parts from upstream (`scripts/fork/upstream.json`), then its own releases, newest
 * first, and the changes each brought, from its history (`scripts/fork/whats-new.ts`). Chinese where the app is
 * Chinese, English in every other language (the fork's own words have no more).
 */
export function WhatsNewPage({ changes = FORK_CHANGES }: { changes?: ForkChanges }) {
  const { t, i18n } = useTranslation();
  const fork = changes.fork;
  const say = (w: { zh: string; en: string }) => forkWords(w, i18n.language);
  const count: Record<ForkPart, number> = {
    differences: fork.differences.length,
    dropped: fork.dropped.length,
    "not-merged": fork.notMerged.length,
  };
  return (
    <Frame title={t("help.whatsNew")} back={<BackToCenter />}>
      <section className="help__group">
        <h2>{say(fork.labels.section)}</h2>
        <ul className="help__list">
          {FORK_PARTS.map((part) => (
            <li key={part}>
              <Link to="/whats-new/$part" params={{ part }} className="help__item">
                <span className="help__item-title">{say(fork.labels[PART_LABEL[part]])}</span>
                <span className="help__item-sub">{count[part]}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="help__meta">{`${say(fork.labels.synced)}: ${fork.synced.label} (${fork.synced.sha}, ${fork.synced.date})`}</p>
      </section>
      {changes.releases.map((release) => (
        <section key={releaseHeading(release)} className="help__group">
          <h2>{releaseHeading(release)}</h2>
          <ul className="help__changes">
            {release.changes.map((change) => (
              <li key={`${change.date}:${change.kind}:${change.text}`}>
                <span>{change.text}</span>
                <span className="help__meta">
                  {[change.kind, change.scope, change.date].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
          {release.note ? <p className="help__meta">{release.note}</p> : null}
        </section>
      ))}
    </Frame>
  );
}

/** One part of "Fork from upstream": how it differs, what it leaves out and why, or the commits not merged. */
export function ForkPartPage({ part, changes = FORK_CHANGES }: { part: string; changes?: ForkChanges }) {
  const { i18n } = useTranslation();
  const fork = changes.fork;
  const say = (w: { zh: string; en: string }) => forkWords(w, i18n.language);
  if (!isForkPart(part)) throw notFound();
  const title = say(fork.labels[PART_LABEL[part]]);
  if (part === "differences" || part === "dropped") {
    const rows =
      part === "differences"
        ? fork.differences.map((d) => ({ key: d.title.en, head: say(d.title), text: say(d.text) }))
        : fork.dropped.map((d) => ({ key: d.what.en, head: say(d.what), text: say(d.why) }));
    return (
      <Frame title={title} back={<BackToNews />}>
        <article className="md help__doc">
          {rows.map((row) => (
            <Fragment key={row.key}>
              <h2>{row.head}</h2>
              <p>{row.text}</p>
            </Fragment>
          ))}
        </article>
      </Frame>
    );
  }
  return (
    <Frame title={title} back={<BackToNews />}>
      <p className="page-sub">{say(fork.labels.notMergedNote)}</p>
      <p className="help__meta">
        {`${say(fork.labels.synced)}: ${fork.synced.label} (${fork.synced.sha})`}
        <br />
        {`${say(fork.labels.checked)}: ${fork.checked.sha} (${fork.checked.date})`}
      </p>
      {notMergedByReason(fork).map((group) => (
        <section key={group.why.en} className="help__group">
          <h2>{`${say(fork.plans[group.plan])} · ${group.commits.length}`}</h2>
          <p className="help__reason">{say(group.why)}</p>
          <ul className="help__changes">
            {group.commits.map((n) => (
              <li key={n.sha}>
                <span>{n.subject}</span>
                {n.note ? <span className="help__meta">{say(n.note)}</span> : null}
                <span className="help__meta help__sha">
                  {`${n.sha} · ${n.date} · ${n.release ? `${say(fork.labels.released)} ${n.release}` : say(fork.labels.unreleased)}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Frame>
  );
}
