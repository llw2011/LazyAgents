# Logo

LazyAgents' mark is this fork's own (it replaced upstream agentes.chat's agent mark): a round, sleepy amber face
with an antenna and two "z"s, on an indigo rounded tile. Wordmark: "Lazy" regular and "Agents" semibold, one word.

- Source: `packages/ui/src/brand/lazyagents.js` (geometry and colors, 1024 square); `docs/brand/lazyagents.svg`.
- Web and desktop: `Logo` / `LogoMark` (`packages/ui/src/components/Logo.tsx`); phone: `apps/mobile/src/ui/LogoMark.tsx`.
- App icons: `packages/ui/scripts/app-icons/scenes.mjs` (`node packages/ui/scripts/app-icons.mjs`); the desktop's
  are drawn at build time (`apps/desktop/scripts/icons.ts`).
- Other pictures (email logos, share card, splash, notification icon, push badge, agent computer's desktop mark):
  `python3 scripts/fork/brand-images.py`.
- Colors: tile #312e81 → #1e1b4b, face #fcd34d → #f59e0b, eyes #1e1b4b, "z" #fef3c7.

The agents' own avatars (the agent engine, `packages/ui/src/agent/engine.js`) are product art, not the logo.
