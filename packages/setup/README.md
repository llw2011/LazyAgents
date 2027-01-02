# LazyAgents setup

Build `@lazyagents/setup` locally. The `lazyagents-setup` command is private to this workspace and is not published to npm.

The self-host setup for [LazyAgents](https://github.com/llw2011/LazyAgents), a modified fork of
agentes.chat. Run it from this fork's checkout, with its compose file and locally built Docker image.
It can use your Tailscale network, a public domain, or localhost. This package is private and is not
published to npm. See [SELF_HOSTING.md](../../SELF_HOSTING.md#install) for the complete instructions.

```sh
bun packages/setup/src/index.ts            # asks for what it needs
bun packages/setup/src/index.ts --dry-run  # prints the plan, changes nothing
bun packages/setup/src/index.ts --help     # every option
```

Use the Bun version named in the root `package.json`, and Docker with Compose 2.23.1 or newer.
Build `lazyagents:local` first. The optional root `install.sh` requires `AGENTES_INSTALL_SETUP` to
name this fork's built `packages/setup/dist/index.js`; it never runs the upstream npm package.
Its `--plan` describes prerequisites without installing anything. The setup's own `--dry-run`
describes the instance configuration without writing or starting it.

The same setup also ships in the app's image:

```sh
docker run --rm -it --user "$(id -u):$(id -g)" -v "$PWD":/work -w /work lazyagents:local setup
```

## What it does

It looks at the current directory first and fills in only what's missing, so running it again is
safe. A `PUBLIC_URL` of your own (nginx, a tunnel) stays as it is, and choosing another way in
removes the old one's container.

1. **Docker:** checks Docker and Compose, and says how to install what's missing.
2. **How people reach it:** Tailscale (private HTTPS on your tailnet, recommended), a public domain
   (Caddy with a Let's Encrypt certificate, on ports 80 and 443), or this machine only.
3. **Tailscale:** shows the admin console steps, with their links (MagicDNS and HTTPS on, an auth
   key), and checks the key you paste. An OAuth client secret works too, for installs with nobody at
   the console.
4. **`.env`:** writes it readable by you only, with every secret generated, and keeps what's
   already there.
5. **Email** for invitations and password resets, optional: an SMTP server or a Resend-compatible
   API.
6. **The agents' computer:** this machine, by default where it can be (Linux as root with systemd built
   with `BPF_FRAMEWORK` and apt-get, each agent a user of their own with a screen; under 4 GB of memory, no
   screens or browsers, which an AI plan's sign-in doesn't need; on
   Linux without `BPF_FRAMEWORK`, such as Ubuntu, simple mode: every agent as one user, `agentes`, without
   sudo; a Mac, agents working as you with a browser, Claude Code and Codex, commands on unless you say no).
   Then **what the agents need there**: it checks for their browser (Google Chrome, or Chromium on ARM), the
   packages for their screens, Claude Code and Codex, says what's there, and asks about each one missing
   (yes by default; `--requirements all|none|<list>` answers for all).
7. **Start:** requires this checkout's `docker-compose.yml`, runs `docker compose up -d`,
   waits for Tailscale, the HTTPS certificate and `/api/health`, writes `PUBLIC_URL` from the
   address Tailscale gives the server, and sets up the agents' computer.
8. **The end:** the address, the link that opens the LazyAgents phone or desktop app on it with its QR code
   (for an https address), and what to do next.

## Preparing a Linux server

Run the setup **on the server**, as root, in the directory with your `.env`. Running just the Docker
containers leaves the host alone. If you previously declined to use this server for agents, pass
`--computer yes` to turn it on.

The setup checks for a browser (`browser`), TigerVNC and XFCE (`desktop`), Claude Code (`claude`) and
Codex (`codex`). With commands enabled it also offers Git, ripgrep, Python 3 and Node.js (`tools`).
When each agent has its own Linux user, `desktop-use` adds the packages for reading and controlling
apps. The agent still needs permission to do that. In simple mode people can watch and control a
screen, and agents share the Linux user.

Use `--requirements all`, `--requirements none` or a comma-separated list such as
`--requirements desktop,tools`. A new system-mode computer always includes its browser and screen.
The setup checks again after installation. If a program is missing, it keeps the chat address in the
result, exits with code 1 and lists the groups to retry in `missingRequirements` with `--json`.
Run it again in the same directory to repair the missing programs. A Claude Code or Codex that is there
but doesn't start (`--version` fails, or takes over 10 seconds) counts as missing.

## For scripts and AI agents

Every answer is a flag or an `AGENTES_SETUP_<OPTION>` variable (`--tailscale-key` is
`AGENTES_SETUP_TAILSCALE_KEY`). With `--json` nothing is asked, stdout gets one JSON object (the
address, the app link, health and next steps, or the failed check and its fix), and progress goes to
stderr.
Without a terminal, answers are read from stdin one per line, and an empty line or the end of the
input takes the default.
`--typesafe-key` (or `AGENTES_SETUP_TYPESAFE_KEY`) adds your TypeSafe key for Jev after checking
it. Without it, the app asks the owner after setup.

```sh
AGENTES_SETUP_TAILSCALE_KEY='tskey-client-…' bun packages/setup/src/index.ts --network tailscale --email skip --json
```

Exit code 0: done; 1: a check failed; 2: a wrong option.

The guide, with the phone app, backups and upgrades: `SELF_HOSTING.md` in the LazyAgents source, and once a server runs, its own page at `<your server>/docs/self-hosting` (no server exists yet where this installs, so there is nothing to link). The full reference, with a
runbook for agents and troubleshooting, is `SELF_HOSTING.md` in the LazyAgents repository.

## License

MIT. LazyAgents itself is AGPL-3.0-only.
