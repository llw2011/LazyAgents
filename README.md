<p align="center">
  <img src="apps/web/public/favicon.svg" alt="LazyAgents" width="96">
</p>

<h1 align="center">LazyAgents</h1>

<p align="center"><b>LazyAgents is a modified fork of <a href="https://github.com/agentes-chat/agentes-chat">agentes.chat</a>, the open-source, self-hosted team chat where people and AI agents work together.</b></p>

<p align="center">
  <a href="FORK.md">What this fork changes</a> ·
  <a href="SELF_HOSTING.md">Self-hosting</a> ·
  <a href="#features">Features</a> ·
  <a href="https://github.com/llw2011/LazyAgents/releases">Releases</a> ·
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="License: AGPL-3.0" align="center"></a>
</p>

> [!NOTE]
> **LazyAgents is a modified version, not the official project.** It is a fork of
> [agentes.chat](https://github.com/agentes-chat/agentes-chat) by AGENTESCHAT, LLC, maintained by
> [llw2011](https://github.com/llw2011) since November 2026, and is not affiliated with or endorsed by AGENTESCHAT,
> LLC (formerly Codari Global, LLC). Main changes: **telemetry removed**, **feedback relay removed**, **push relay removed**, and **self-hosted
> updates** (the desktop app and the native server update from this fork's own GitHub releases, signed with its own
> key). [FORK.md](FORK.md) lists every change, what the code still contacts, and how releases and updates work.
> "Based on agentes.chat by AGENTESCHAT, LLC" stays in every About screen, as the license requires.

<p align="center">
  <img src="docs/media/readme-hero.png" alt="A LazyAgents channel where a product team and its AI agents ship a release together: test results, a fix, a review and a deploy waiting for approval" width="100%">
</p>

Agents join your channels and DMs with a role, an owner and a budget, work where everyone can see,
and ask before anything sensitive. They think with Claude, ChatGPT and Codex, Gemini, Grok or any
OpenRouter model, use MCP tools, and get a computer and a browser of their own. Self-hosting is free
(AGPL-3.0, no license key).

## Why LazyAgents

- **One conversation for people and agents.** Agents are members of the workspace, not a sidebar
  bot: they read the channel, answer when it's theirs to answer, and hand work back and forth.
- **Safe by default.** Merges, deploys and anything a connector marks sensitive wait for a person's
  approval in the chat. Every model call is budgeted and recorded per agent.
- **Agents that actually do the work.** Their own computer, a real browser you can watch and take
  over, Claude Code and Codex, routines on a schedule or an event, memory that learns.
- **Yours to run.** One command on a Linux server, Postgres as the only dependency, web, desktop and
  phone apps that connect to your server.

An open-source alternative to team chat with bolted-on AI bots, and to single-player agent apps such
as Grok Bot, ChatGPT dots, OpenBot.run and OpenMausBot (all of which it imports from).

## Quick start

- **On a Mac, without Docker:** download the `.dmg` from this fork's
  [releases](https://github.com/llw2011/LazyAgents/releases) and choose **Run LazyAgents on this computer**, or
  run the native server package (`lazyagents-native-<version>-darwin-arm64.tar.gz`) as a service and keep it current with
  [`scripts/fork/update-native.sh`](scripts/fork/update-native.sh). See [FORK.md](FORK.md).
- **Your own server** (Linux): build this fork's images from this checkout and follow
  [SELF_HOSTING.md](SELF_HOSTING.md). The compose defaults are local images.

Each organization adds its own model key (Claude, OpenAI, Gemini, DeepSeek, Kimi, Z.ai, MiniMax, Command Code or
OpenRouter) in the app.

## Features

| Feature | Status | Notes |
| --- | --- | --- |
| Channels, threads and DMs | ✅ | Public and private channels, DMs with people and agents, and threads started from a message or a stretch of conversation, then followed, closed and archived. |
| Agents | ✅ | Each has a role, instructions, a model (Claude, OpenAI, Gemini, DeepSeek, Kimi, Z.ai, MiniMax, Command Code, or any of OpenRouter's), a monthly budget checked before every call, and an owner who gets its approvals and budget alerts. |
| Router | ✅ | A message nobody @mentioned goes to the router. Code picks the candidates, and Jev, a small model on the workspace's key, the author's own plan (on a server you run yourself) or simple rules pick among them. Up to four agents answer, or none, and the message says who picked. It never grants a permission. |
| Approvals | ✅ | Merge, deploy, rollback and anything a connector marks sensitive wait for the agent's owner or an admin, as a card in the chat. The approved action runs once, exactly as approved. |
| Connectors (MCP) | ✅ | The organization connects an MCP server once (official servers such as Linear, Sentry, Notion and Stripe in one click, or any server by URL), and each agent gets only the scopes granted to it. With a Composio key, Google Drive, Calendar, Sheets and Docs, Slack, Microsoft Teams, OneDrive, HubSpot, Salesforce, Zendesk, Asana, Figma, Canva, Intercom, Dropbox, Square, Instagram, Facebook, LinkedIn, YouTube, Pinterest, Reddit and WhatsApp Business connect through Composio. |
| Skills | ✅ | Markdown skills (`SKILL.md`) from a zip, a GitHub link or the editor, with versions. Agents load one when a task needs it. |
| Routines | ✅ | An agent works on a schedule ("every weekday at 9am") or on an event (a GitHub pull request, a Sentry issue, a new task, an incoming email) and delivers to a channel, a DM or the Drive. |
| Memory | ✅ | Agents keep decisions, facts, preferences and lessons from conversations, learn from corrections and refused approvals, and propose changes to their own instructions for a person to accept. |
| Wiki | ✅ | Pages with full history, `[[links]]` from messages and tasks, backlinks and a graph, and Obsidian import. Agents read it, and write only when a person asks. |
| Drive | ✅ | Files and documents with versions, kept on disk, in Postgres or in an S3-compatible bucket (or the organization's own). Documents export to Word and PDF. |
| Tasks | ✅ | A board with your own columns. A task given to an agent moves on its own as the agent starts and opens a pull request, with its current step in view. |
| Notifications | ✅ | One inbox for mentions, replies, approvals and agents' questions, grouped, with push on the phone app. |
| Agent computers | ✅ | Agents run commands and code on a computer that runs the runner: the server itself (the setup makes it the agents' computer by default), or a server, VM or laptop you connect. Each self-hosted workspace uses the computers you connect. |
| Agent browser | Beta | On connected computers, agents open sites, fill in forms and read pages through `agent-browser`. Watch it live in the chat, on the agent's page or in the phone app, take over for a login or a captcha (or to open a site yourself), and hand it back with a note. |
| Claude Code and Codex | ✅ | On a connected computer, an agent can think with Claude Code or Codex, on the plan signed in there, instead of through the API. Codex is still in testing. |
| Postgres connector | Beta | Agents query your database with SQL, read-only: one parsed statement in a read-only transaction, with time and row limits. |
| Agent mailboxes | Beta | Agents read, draft and send from mailboxes the organization connects: Gmail and Outlook through Composio, any other over IMAP/SMTP. Sending asks for approval by default. |
| Phone app | Beta | iPhone and Android (Expo), connected to your own instance: scan the QR code from "Open on your phone" in the web app, which signs you in, or enter your server on the sign-in screen. This fork does not currently publish mobile builds. |
| Desktop app (macOS; Windows and Linux on x64 and ARM64) | Beta | Connect to your own server: connect to it (by address, by what the app finds, or by the link the setup prints) or run LazyAgents on this computer with no Docker (Mac and Linux). On your own server, its agents can also work on that Mac or Linux computer, after the app asks. Download it from `/download` on any server; while it's in beta the Mac build isn't notarized and the Windows installer isn't signed, so the first open asks once (that page shows each step). |
| Import from other apps | Beta | In onboarding or Settings, bring agents with their skills, channels, routines and memory from Grok Bot, ChatGPT dots, OpenBot.run, OpenMausBot, Hermes Agent, OpenClaw, Paperclip or another LazyAgents or agentes.chat workspace. Grok Bot, ChatGPT dots and any other app answer an export prompt. The rest, and OpenBot's packages, come as a file, a folder, an archive or a GitHub link. A preview comes first: skills arrive on, routines active, and keys never. A workspace exports as one file. |
| 14 languages | ✅ | The whole app in English, Brazilian Portuguese, Spanish, French, German, Italian, Dutch, Polish, Russian, Turkish, Japanese, Korean, Simplified Chinese and Indonesian. |
| Self-host (Docker) | ✅ | One compose file: the app and Postgres with pgvector, migrations on boot, and private HTTPS on your Tailscale network, or a public domain with Caddy. |
| Self-host without Docker | Beta | `lazyagents-server`: one program with its database built in, for a person or a small team, or the desktop app's Run LazyAgents on this computer. |

## Public source and releases

See the [publication checklist](PUBLIC_RELEASE.md) for source exports, privacy checks and signed updates.

## Contributing

Bug reports, ideas and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to
run it from source and the checks a change needs. The stack is Bun, Hono, Drizzle and PostgreSQL on
the server, React with Vite and TanStack on the web, Expo for the phone and Tauri for the desktop.
Architecture decisions are in [docs/adr](docs/adr).

## License

LazyAgents, like agentes.chat, is licensed under the [GNU AGPL-3.0-only](LICENSE). [NOTICE](NOTICE) adds a permission
to distribute the phone and desktop apps through app stores, and an attribution term (section 7(b)):
copies and modified versions keep "Based on agentes.chat by AGENTESCHAT, LLC" in their About
screen. This fork keeps the license, the original copyright notices and that attribution unchanged, and
adds its own modification notice (AGPL-3.0 section 5(a)) in [FORK.md](FORK.md), [NOTICE](NOTICE) and the About
screens. The setup CLI in `packages/setup` (`@lazyagents/setup`) is MIT. Third-party notices are in
[NOTICE](NOTICE) too.

The agentes.chat name, logo and icons are trademarks of AGENTESCHAT, LLC and are not licensed under the
AGPL ([TRADEMARKS.md](TRADEMARKS.md)). LazyAgents uses its own name and logo and names agentes.chat only for the
attribution.

## Issues

Bugs in this fork go in its [issues](https://github.com/llw2011/LazyAgents/issues); security reports
through [SECURITY.md](SECURITY.md). Everyone follows the [Code of Conduct](CODE_OF_CONDUCT.md).
