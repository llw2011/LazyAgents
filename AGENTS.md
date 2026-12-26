# LazyAgents

A Slack/Teams-style workspace where people and AI agents work together. A Bun + Hono + Drizzle server on PostgreSQL,
a Vite + React web app, an Expo phone app and a Tauri desktop app, all AGPL-3.0-only (`LICENSE`, `CONTRIBUTING.md`).

This file is for every coding agent and contributor. Claude Code reads `CLAUDE.md`, which imports this file.

## Commands

`bun run ci:local` (most of CI's checks, on this machine) · `bun test <file>` · `bun run typecheck` · `bun run lint` ·
`bun run format` · `bun run check:boundaries` · `bun run check:licenses` · `bun run db:generate <name>` ·
`bun run docs:env` · `bun run dev`

Run lint, typecheck, the tests you touched and boundaries before calling work done. Tests run on in-memory PGlite and
fakes: no Docker, no local Postgres, no `.env`, no network. Run one test file at a time (`bun test path/to/x.test.ts`);
CI runs the whole suite and is the verdict.

A test earns its place by failing on a mistake a person would suffer from. Write none that:

- checks that something you removed is still gone: delete its old tests instead (an absence under a condition, such as
  a button a member without the right isn't offered, is behaviour: test it);
- quotes the code: a line of source, a prop, a class or a stylesheet's value (counters `phone-source-reads` and
  `css-value-pins`, `apps/web/test/text-pin-ratchet.test.ts`);
- repeats a constant, what the types already prove, or another test.

## Where the rest is

- The non-negotiables (one required dependency, the edition boundary, `org_id` everywhere, the Model Gateway, env vars,
  immutable migrations) and the map of where every backend piece lives: `CLAUDE.md`, sections "Non-negotiables" and
  "Map". Read them before changing the server, the engine or a package.
- Architecture decisions: `docs/adr/`. A new decision, or a change to one, gets an ADR.
- Every file is public: no internal planning ids or private docs (`bun run check:boundaries`), and no real people's
  data. Fixtures use made-up names and `example.com` addresses.

## Changing the UI

The product has its own design system: build from its kit, never from generic components. Each folder's rules name the
check that enforces them:

- `packages/ui/AGENTS.md`: the kit, its tokens and its own checks.
- `apps/web/AGENTS.md`: screens, the counters CI holds, the layout checks, states, text, stories, and
  `scripts/ui-check.ts` (what a change adds against the rules).
- `apps/mobile/AGENTS.md`: the phone app and its own kit (`apps/mobile/src/ui`).
- `apps/desktop/AGENTS.md`: the desktop app's windows and the engines they render on.
- `tools/catalog/README.md`: the catalog of every kit part and screen in each of its states.

A web change has a phone twin and the other way round: change both, or say why in the pull request
(`.github/PULL_REQUEST_TEMPLATE.md`).

## This fork (LazyAgents)

This checkout is LazyAgents, a fork of agentes.chat. Read `FORK.md` before changing anything the fork owns. Every
agent that takes this project over keeps the record of how it parts from upstream, in `scripts/fork/upstream.json`:

1. **Every upstream commit not merged gets a plan and a reason.** Before a sync and before every release, fetch
   upstream (`git fetch upstream main`), run `bun scripts/fork/whats-new.ts`: it lists each commit with no reason yet.
   Review each one (its subject, body and files) and add it to `reviewed` with a `reason` key. A reason says what the
   next sync does with it (`plan`: `merge`, `change` = merged with a part changed, `apk` = needs a new APK,
   `never`) and why, in Chinese (`zh`) and English (`en`). Use an existing reason where it fits; add one to `reasons`
   where none does; add a `note` for what only that commit needs. Native phone changes are `apk`, a migration is
   merged after the fork's own, a part upstream sends home or only serves its Cloud is `change` or `never`.
2. **Every upstream sync** updates `synced` to the upstream commit merged, adds what the merge removes to `dropped`
   (what and why), and drops the merged commits from `reviewed`.
3. **A new fork-only behaviour** (one upstream doesn't have) goes under `differences`.
4. Run `bun scripts/fork/whats-new.ts` again and commit the `packages/client/src/lib/fork-changes.json` it writes.
   At a release, run it once more after the release commit, before any APK or OTA is built, so the phone's What's new
   lists that release and every merge in it.
5. `bun test scripts/fork` holds this: the app's copy must match `upstream.json`, `synced` must be the commit the
   newest upstream sync merged, and no upstream commit not merged may be left without a reason.

The phone shows all of it in Você › What's new › Fork from upstream; the web app (and the desktop app's windows, which open
the server's pages) in Help › What's new (`/whats-new`), and the Help center at `/help`.

## Commits and pull requests

Conventional Commits with a scope (`feat(web): …`, `fix(engine): …`). Keep pull requests focused, with tests where
behaviour changes. Contributions follow this fork’s license terms in `CONTRIBUTING.md`.
