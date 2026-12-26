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
import { Button, Logo } from "@agenteschat/ui";
import { Link, notFound, useCanGoBack, useRouter } from "@tanstack/react-router";
import { createContext, Fragment, type ReactNode, useContext } from "react";
import { useTranslation } from "react-i18next";
import { useDocumentTitle } from "@/lib/desktop";
import { type HelpPlace, placeHref } from "@/lib/help-dialog";
import "./help.css";

/**
 * The Help center and What's new, read in the app. One body per place (`HelpPlaceBody`), in two frames: the dialog
 * over the page the person is on (`HelpDialogHost`), and the public pages `/help`, `/help/<page>`, `/whats-new` and
 * `/whats-new/<part>` (a link from the desktop app, an agent or an email lands there, signed out too). They hold the
 * help pages the app ships (`packages/i18n/src/help`) and this fork's own changes
 * (`packages/client/src/lib/fork-changes.json`): no site opens. The phone's twin is
 * `apps/mobile/src/features/me/HelpPages.tsx`.
 */

/** Inside the dialog: a link to another place moves the dialog there. Outside it, a link is the router's. */
const GoTo = createContext<((place: HelpPlace) => void) | null>(null);
export const HelpGoTo = GoTo.Provider;

function PlaceLink({ to, className, children }: { to: HelpPlace; className?: string; children: ReactNode }) {
  const go = useContext(GoTo);
  if (go)
    return (
      <a
        href={placeHref(to)}
        className={className}
        onClick={(e) => {
          if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          go(to);
        }}
      >
        {children}
      </a>
    );
  switch (to.kind) {
    case "index":
      return (
        <Link to="/help" className={className}>
          {children}
        </Link>
      );
    case "doc":
      return (
        <Link to="/help/$slug" params={{ slug: to.slug }} hash={to.section} className={className}>
          {children}
        </Link>
      );
    case "news":
      return (
        <Link to="/whats-new" className={className}>
          {children}
        </Link>
      );
    case "part":
      return (
        <Link to="/whats-new/$part" params={{ part: to.part }} className={className}>
          {children}
        </Link>
      );
  }
}

const PART_LABEL: Record<ForkPart, keyof ForkChanges["fork"]["labels"]> = {
  differences: "differences",
  dropped: "dropped",
  "not-merged": "notMerged",
};

/** What a place is called: the dialog's title and the page's heading. */
export function usePlaceTitle(place: HelpPlace, changes: ForkChanges = FORK_CHANGES): string {
  const { t, i18n } = useTranslation();
  if (place.kind === "index") return t("help.center");
  if (place.kind === "news") return t("help.whatsNew");
  if (place.kind === "doc") return helpDocument(place.slug, i18n.language).title;
  return forkWords(changes.fork.labels[PART_LABEL[place.part]], i18n.language);
}

/** Help center: the help pages the app ships, in the app's language (English where a page has no translation). */
function IndexBody() {
  const { i18n } = useTranslation();
  return (
    <ul className="help__list">
      {LOCAL_HELP_PAGES.map((slug) => {
        const doc = helpDocument(slug, i18n.language);
        return (
          <li key={slug}>
            <PlaceLink to={{ kind: "doc", slug }} className="help__item">
              <span className="help__item-title">{doc.title}</span>
              <span className="help__item-sub">{doc.summary}</span>
            </PlaceLink>
          </li>
        );
      })}
    </ul>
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
              <PlaceLink key={key} to={{ kind: "doc", slug: to.slug, section: to.section }} className="ac-link">
                {part.text}
              </PlaceLink>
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
function DocBody({ slug }: { slug: string }) {
  const { i18n } = useTranslation();
  if (!isHelpSlug(slug)) throw notFound();
  const doc = helpDocument(slug, i18n.language);
  return (
    <>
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
    </>
  );
}

/**
 * What's new: first how this fork parts from upstream (`scripts/fork/upstream.json`), then its own releases, newest
 * first, and the changes each brought, from its history (`scripts/fork/whats-new.ts`). Chinese where the app is
 * Chinese, English in every other language (the fork's own words have no more).
 */
function NewsBody({ changes }: { changes: ForkChanges }) {
  const { i18n } = useTranslation();
  const fork = changes.fork;
  const say = (w: { zh: string; en: string }) => forkWords(w, i18n.language);
  const count: Record<ForkPart, number> = {
    differences: fork.differences.length,
    dropped: fork.dropped.length,
    "not-merged": fork.notMerged.length,
  };
  return (
    <>
      <section className="help__group">
        <h2>{say(fork.labels.section)}</h2>
        <ul className="help__list">
          {FORK_PARTS.map((part) => (
            <li key={part}>
              <PlaceLink to={{ kind: "part", part }} className="help__item">
                <span className="help__item-title">{say(fork.labels[PART_LABEL[part]])}</span>
                <span className="help__item-sub">{count[part]}</span>
              </PlaceLink>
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
    </>
  );
}

/** One part of "Fork from upstream": how it differs, what it leaves out and why, or the commits not merged. */
function PartBody({ part, changes }: { part: string; changes: ForkChanges }) {
  const { i18n } = useTranslation();
  const fork = changes.fork;
  const say = (w: { zh: string; en: string }) => forkWords(w, i18n.language);
  if (!isForkPart(part)) throw notFound();
  if (part === "differences" || part === "dropped") {
    const rows =
      part === "differences"
        ? fork.differences.map((d) => ({ key: d.title.en, head: say(d.title), text: say(d.text) }))
        : fork.dropped.map((d) => ({ key: d.what.en, head: say(d.what), text: say(d.why) }));
    return (
      <article className="md help__doc">
        {rows.map((row) => (
          <Fragment key={row.key}>
            <h2>{row.head}</h2>
            <p>{row.text}</p>
          </Fragment>
        ))}
      </article>
    );
  }
  return (
    <>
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
    </>
  );
}

/** What a place shows, under its title: the one body both frames draw. */
export function HelpPlaceBody({ place, changes = FORK_CHANGES }: { place: HelpPlace; changes?: ForkChanges }) {
  switch (place.kind) {
    case "index":
      return <IndexBody />;
    case "doc":
      return <DocBody slug={place.slug} />;
    case "news":
      return <NewsBody changes={changes} />;
    case "part":
      return <PartBody part={place.part} changes={changes} />;
  }
}

/** The page's frame: Back and the logo on top, then one reading column. */
function Frame({ place, changes, back }: { place: HelpPlace; changes?: ForkChanges; back?: HelpPlace }) {
  const { t } = useTranslation();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const title = usePlaceTitle(place, changes);
  useDocumentTitle(`${title} · LazyAgents`);
  return (
    <div className="help">
      <header className="help__bar">
        <span className="help__bar-start">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (canGoBack ? router.history.back() : void router.navigate({ to: "/" }))}
          >
            {t("common.back")}
          </Button>
          <Link to="/" aria-label={t("legal.home")}>
            <Logo size={24} />
          </Link>
        </span>
        {back && (
          <PlaceLink to={back} className="help__back">
            {back.kind === "index" ? t("help.center") : t("help.whatsNew")}
          </PlaceLink>
        )}
      </header>
      <main className="page page--narrow">
        <h1 className="page-title">{title}</h1>
        <HelpPlaceBody place={place} changes={changes} />
      </main>
    </div>
  );
}

export const HelpIndexPage = () => <Frame place={{ kind: "index" }} />;

export function HelpDocPage({ slug }: { slug: string }) {
  if (!isHelpSlug(slug)) throw notFound();
  return <Frame place={{ kind: "doc", slug }} back={{ kind: "index" }} />;
}

export const WhatsNewPage = ({ changes = FORK_CHANGES }: { changes?: ForkChanges }) => (
  <Frame place={{ kind: "news" }} changes={changes} back={{ kind: "index" }} />
);

export function ForkPartPage({ part, changes = FORK_CHANGES }: { part: string; changes?: ForkChanges }) {
  if (!isForkPart(part)) throw notFound();
  return <Frame place={{ kind: "part", part }} changes={changes} back={{ kind: "news" }} />;
}
