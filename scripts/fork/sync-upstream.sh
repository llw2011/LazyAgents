#!/bin/sh
# Brings upstream agentes.chat (https://github.com/agentes-chat/agentes-chat) into LazyAgents on a branch of its own,
# for review: never on main, never forced, nothing pushed unless --push.
#
#   scripts/fork/sync-upstream.sh [--base llw/lazyagents] [--upstream-ref main] [--remote llw] [--push]
#
# 1. Adds the remote `upstream` when it is missing, and fetches it.
# 2. Makes sync/upstream-<date> from --base (default: the current branch) and merges upstream/<ref> into it.
# 3. On conflicts, stops and lists them: resolve them, `git commit`, then run the guard (bun test scripts/fork).
# 4. Runs the fork guard (bun test scripts/fork): telemetry, the feedback relay and the push relay must not come
#    back, the updater must stay on this fork's key, releases and OTA token, the LazyAgents name and IDs must stay,
#    and no token may be committed.
#
# Conflict strategy (FORK.md "Following upstream"):
#   - keep LazyAgents' side for the brand: product names, com.llw.lazyagents IDs, the lazyagents:// scheme,
#     ~/.lazyagents folders, lazyagents-server, the logo and icon files (packages/ui/src/brand, scenes.mjs,
#     favicon.mjs, scripts/fork/brand-images.py), tauri.conf.json's name, identifier, version and updater;
#   - keep it for the OTA and release files (ota.rs, update-native.sh, latest-json.ts, fork-release.yml) and the
#     removed telemetry and relays;
#   - take upstream's side for features, then rename any new user-facing "agentes.chat" text to LazyAgents in
#     every locale, leaving the identifiers FORK.md lists ("What still says agentes") as they are;
#   - word files (locales/*.json, en.ts, pt-BR.ts, keys.*.ts): never --theirs or --ours on the whole file; merge them
#     key by key, keep settings.serverUpdates, keep removed words out, LazyAgents in every new word (FORK.md, "The words");
#   - after resolving: bun test scripts/fork packages/i18n, then the tests of the files that changed.
# 5. With --push, pushes the branch to --remote (default llw) as a new branch; open a pull request from it.
set -eu

UPSTREAM_URL="https://github.com/agentes-chat/agentes-chat.git"
BASE=""
REF="main"
REMOTE="llw"
PUSH=0

while [ $# -gt 0 ]; do
  case "$1" in
    --base) BASE="$2"; shift 2 ;;
    --upstream-ref) REF="$2"; shift 2 ;;
    --remote) REMOTE="$2"; shift 2 ;;
    --push) PUSH=1; shift ;;
    -h|--help) sed -n '2,24p' "$0"; exit 0 ;;
    *) echo "sync-upstream: unknown option $1" >&2; exit 1 ;;
  esac
done

cd "$(git rev-parse --show-toplevel)"
if [ -n "$(git status --porcelain)" ]; then
  echo "sync-upstream: the working tree has changes; commit or stash them first" >&2
  exit 1
fi
[ -n "$BASE" ] || BASE=$(git rev-parse --abbrev-ref HEAD)
case "$BASE" in main|master) echo "sync-upstream: pick a fork branch as --base, not $BASE" >&2; exit 1 ;; esac

git remote get-url upstream > /dev/null 2>&1 || git remote add upstream "$UPSTREAM_URL"
git fetch upstream "$REF"

BRANCH="sync/upstream-$(date +%Y%m%d-%H%M)"
git switch -c "$BRANCH" "$BASE"
if ! git merge --no-ff --no-edit "upstream/$REF" -m "Merge upstream agentes.chat ($REF) into $BASE"; then
  echo
  echo "Conflicts on $BRANCH (keep LazyAgents' side for the brand, IDs, OTA/updater and removed relays; see --help):"
  git diff --name-only --diff-filter=U
  echo "Resolve them, git commit, then: bun test scripts/fork"
  exit 2
fi

echo "Merged. The fork guard:"
if ! bun test scripts/fork; then
  echo "sync-upstream: the fork guard failed on $BRANCH: something upstream brought back what this fork removed." >&2
  exit 3
fi

if [ "$PUSH" -eq 1 ]; then
  git push -u "$REMOTE" "$BRANCH"
  echo "Pushed $BRANCH to $REMOTE: open a pull request into $BASE."
else
  echo "On $BRANCH. Check it (bun run typecheck, bun run lint, the tests), then push it yourself:"
  echo "  git push -u $REMOTE $BRANCH"
fi
