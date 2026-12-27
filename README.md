<p align="center">
  <img src="docs/brand/lazyagents.svg" alt="" width="80">
</p>

<h1 align="center">LazyAgents</h1>

<p align="center"><b>A team chat where people and AI agents work together, on your own server.</b></p>

<p align="center">
  <a href="https://github.com/llw2011/LazyAgents/releases">Download</a> ·
  <a href="SELF_HOSTING.md">Self-hosting</a> ·
  <a href="FORK.md">What's different</a> ·
  <a href="README.zh-CN.md">中文</a> ·
  <a href="https://github.com/llw2011/LazyAgents/issues">Issues</a>
</p>

LazyAgents is a fork of [agentes.chat](https://github.com/agentes-chat/agentes-chat). You get the same app:
channels, DMs, tasks, a wiki, and agents with their own role, budget and computer. The fork changes where your
data goes, where updates come from, and a few things we fixed or added along the way.

It is self-hosted only. No usage reports, no analytics, and no upstream relays. Your chats, tasks and files stay
in your own database.

<p align="center">
  <img src="docs/media/lazyagents-how-it-works.svg" alt="Apps on web, desktop and Android talk to your LazyAgents server. The server talks to the agents' computers, an optional voice service, and the AI models you pick. Usage reports, analytics, problem reports, upstream relays, Cloud and upstream updates are not in LazyAgents." width="100%">
</p>

## What you can do

- **Talk to agents like teammates.** Post in a channel or a DM. The agent whose job it is answers, in the thread.
- **Let agents use a computer.** Each agent can get a browser, a shell and files on a machine you choose.
  You can watch it live and take over at any time.
- **Stay in control.** Risky steps, like a deploy or a merge, wait for a person to say yes. Every model call
  has a budget.
- **Use the models you already pay for.** Claude, ChatGPT and Codex, Gemini, Grok, OpenRouter, or a local model.
- **Call an agent.** Voice and video calls work when you run a voice service (see [Calls](#calls)).

## How it differs from agentes.chat

The table shows what this fork really does today. It is kept in sync with every upstream merge.

| | agentes.chat | LazyAgents |
| --- | --- | --- |
| Hosting | Cloud or self-hosted | Self-hosted only |
| Usage report, analytics | Built in | Removed |
| Problem reports, feedback | Sent to the upstream team | Removed, or your own email only |
| Phone pushes | Through an upstream relay | Straight from your server to Firebase and Apple |
| Updates | Upstream's builds and stores | Signed with this fork's keys, from this repo only |
| Name, IDs, data folder | `agentes`, `~/.agentes` | `LazyAgents`, `com.llw.lazyagents`, `~/.lazyagents` |
| Versions | Upstream's numbers | Desktop and server `0.0.1-beta.N`, Android `0.1.x` |
| New workspaces | Never ask before acting | Ask when a step is risky |
| Help and What's new | Pages on agentes.chat | Inside the app, no outside links |
| Windows app | Unsigned | Self-signed, updates in the app |

**Added in this fork**

- **Server updates in Settings.** Check, verify the signature, install side by side, and roll back if it
  won't start. `update-native.sh` does the same from a terminal.
- **Voice settings.** A self-hosted VoxCPM2 voice, local speech-to-text, and a call reply model.
  On "Auto", a call uses the agent's own model and falls back if it fails.
- **Codex models per account.** Each Codex account shows the models it can really use.
- **Browser tabs come back.** An agent's browser still stops after 15 idle minutes to save memory.
  When it starts again, its tabs open again, and the agent is told.
- **Calls on the phone.** A call that can't connect says so after 15 seconds, with Retry and Leave.
- **What's new explains every upstream commit.** Merged, not merged, and why, in English and Chinese.

**Left out on purpose**

Usage report · product analytics · problem reports · feedback and push relays · hosted Cloud and Cloud meetings ·
Cloud contact sync · upstream update feeds and store links · the CLA, commercial license and funding links ·
upstream's name and logo. The full list, with a reason for each, is in [FORK.md](FORK.md).

**Upstream sync.** Merged through upstream `main` at
[`2ed8102f5a`](https://github.com/agentes-chat/agentes-chat/commit/2ed8102f5a) (2026-12-27), with no upstream
commit left unreviewed. Each merge is checked against upstream's own tests before a release.

## Download

Get the newest build from [Releases](https://github.com/llw2011/LazyAgents/releases).

| You have | Get | First open |
| --- | --- | --- |
| Mac (Apple chip or Intel) | `lazyagents_<version>_universal.dmg` | Not notarized: open it once from System Settings › Privacy & Security › Open Anyway |
| Windows 10/11, x64 | `lazyagents_<version>_x64-setup.exe` | Self-signed: SmartScreen asks once, click More info › Run anyway |
| A server (Mac or Linux) | `lazyagents-native-<version>-<system>.tar.gz` or `install.sh` | See [Self-hosting](SELF_HOSTING.md) |
| Docker | `docker-compose.yml` | See [Self-hosting](SELF_HOSTING.md) |
| Android | Not on Releases yet | Build it from `apps/mobile` |

The desktop apps update themselves from this repo. The server updates from Settings › Server updates.

## Run it yourself

You need [Bun 1.4.4](https://bun.sh) and PostgreSQL 15 or newer with pgvector.

```sh
git clone https://github.com/llw2011/LazyAgents.git
cd LazyAgents
bun install --frozen-lockfile
cp .env.example .env
# set DATABASE_URL and AGENTES_SECRET in .env
bun run dev
```

Open [localhost:5173](http://localhost:5173). The first account you create owns the server. Add your model keys
in the workspace settings. For a real install, follow [Self-hosting](SELF_HOSTING.md).

### Calls

Calls need a voice service that you run next to the server. Set `VOICE_SERVICE_URL`, `VOICE_SERVICE_TOKEN`
and `VOICE_BRIDGE_TOKEN` in `.env` (all three, see `.env.example`). Call audio goes straight between the apps and
the voice service, not through a web tunnel. A phone on mobile data needs a TURN server to reach it.

### Your data

Self-hosting does not mean nothing leaves your server. When you use an online model, your prompt goes to that
model's company. Connectors, web search and phone pushes also talk to outside services. Turn on only what your
team is fine with.

## Help and contributing

- Bugs and ideas: [Issues](https://github.com/llw2011/LazyAgents/issues)
- Security problems: report them privately, see [SECURITY.md](SECURITY.md)
- Code: [CONTRIBUTING.md](CONTRIBUTING.md) and [PUBLIC_RELEASE.md](PUBLIC_RELEASE.md)

## License and credit

LazyAgents is based on **agentes.chat by AGENTESCHAT, LLC** ([agentes.chat](https://agentes.chat)).
Copyright © 2026 AGENTESCHAT, LLC and contributors. Changes since November 2026 are by
[llw2011](https://github.com/llw2011) and contributors.

LazyAgents is a modified fork, maintained on its own. It is not affiliated with or endorsed by AGENTESCHAT, LLC.
"agentes.chat" and its logo are their trademarks, see [TRADEMARKS.md](TRADEMARKS.md).

The code is licensed under [AGPL-3.0-only](LICENSE), with the extra terms in [NOTICE](NOTICE). Those terms
require every copy with a user interface to keep the line "Based on agentes.chat by AGENTESCHAT, LLC" where
people can find it. LazyAgents shows it in Settings › About. The [setup package](packages/setup/LICENSE) stays MIT.
Third-party parts keep their own licenses, listed in [NOTICE](NOTICE).
