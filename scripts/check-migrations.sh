#!/usr/bin/env bash
# Fails when the schema has a change that no migration in drizzle/ covers.
set -euo pipefail

before="$(git status --porcelain --untracked-files=all -- drizzle/)"
# Closed stdin: a rename-or-create question fails instead of waiting.
bunx drizzle-kit generate </dev/null
after="$(git status --porcelain --untracked-files=all -- drizzle/)"

if [[ "$before" != "$after" ]]; then
  echo "The schema has changes without a migration. Run: bun run db:generate"
  exit 1
fi
