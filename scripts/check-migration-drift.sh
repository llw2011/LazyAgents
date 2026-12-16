#!/usr/bin/env bash
# Run from the repository root. Existing work and any generated drift stay on disk.
set -euo pipefail

changes=$(git status --porcelain -- packages/db/migrations)
if [[ -n "$changes" ]]; then
  printf '%s\n' 'Migration check skipped: commit or set aside the existing migration changes first.' "$changes" >&2
  exit 1
fi

bun run db:generate ci-drift-check < /dev/null
changes=$(git status --porcelain -- packages/db/migrations)
if [[ -n "$changes" ]]; then
  printf '%s\n' 'Migration drift found. Generated files were kept for review:' "$changes" >&2
  exit 1
fi
