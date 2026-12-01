#!/usr/bin/env bash
# Covers: REQ-DIST-012, SCN-DIST-012-1
# Reads the `## GitHub Action rerun` section of docs/reference.md for the security boundary of rerun, and checks that README.md links it.
set -euo pipefail
here=$(cd "$(dirname "$0")/../.." && pwd)
sec=$(awk '/^## GitHub Action rerun$/{f=1;next} f&&/^## /{exit} f' "$here/docs/reference.md")
for term in pull_request_target workflow_run "contents: read" secrets "approval" "fork pull requests" "fetch-depth: 0"; do
  echo "$sec" | grep -qF -- "$term" || { echo "the action section lacks: $term"; exit 1; }
done
grep -qF -- "](https://github.com/sonqh/spec-ctx/blob/main/docs/reference.md#github-action-rerun)" "$here/README.md" || { echo "README.md lacks the link to docs/reference.md#github-action-rerun"; exit 1; }
echo "ok: the reference states the rerun boundary and the README links it"
