#!/usr/bin/env bash
# REQ-GOV-035 record a small shop at each moment of one change, with a released spec-ctx.
# tests/gov/upgrade.test.ts opens each moment with the code of this repository.
# Usage: scripts/record-upgrade.sh <version>
# It takes the release from npm and writes tests/fixtures/upgrade/<version>.fast-export. The test needs no network.
set -euo pipefail
version=${1:?usage: scripts/record-upgrade.sh <version>}
out="$(cd "$(dirname "$0")/.." && pwd)/tests/fixtures/upgrade/$version.fast-export"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
npm install --silent --no-audit --no-fund --prefix "$work/release" "spec-ctx@$version"
cli="$work/release/node_modules/spec-ctx/dist/cli.js"

unset SPECCTX_RERUN SPECCTX_OPENSPEC
export SPECCTX_JOURNAL=0 GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=Shop GIT_AUTHOR_EMAIL=shop@example.com GIT_AUTHOR_DATE='2026-01-01T00:00:00Z'
export GIT_COMMITTER_NAME=Shop GIT_COMMITTER_EMAIL=shop@example.com GIT_COMMITTER_DATE='2026-01-01T00:00:00Z'
git init -q -b main "$work/shop"
cd "$work/shop"

# run a command of the release, and show its output when it fails
run() {
  local log
  log=$(node "$cli" "$@" 2>&1) || { printf 'record-upgrade: %s\n%s\n' "$*" "$log" >&2; exit 1; }
}
# the same for a command that must fail
fails() {
  if node "$cli" "$@" > /dev/null 2>&1; then echo "record-upgrade: $* must fail" >&2; exit 1; fi
}
commit() { git add -A; git commit -q -m "$1"; }

# Keep the whole work tree, with the ignored files, as one commit on refs/moments/. The index is a cache, so it stays out.
# The commit message is the answer of `next`.
n=0
moment() {
  local answer tree
  n=$((n + 1))
  answer=$(node "$cli" next --json 2> /dev/null | node -e '
    const { action, state, task, human } = JSON.parse(require("fs").readFileSync(0, "utf8"));
    console.log(JSON.stringify({ action, state, task, human }));')
  tree=$(export GIT_INDEX_FILE="$work/moment-$n"; git add -A -f . ':!.ctx/index.json'; git write-tree)
  git update-ref "refs/moments/$(printf '%02d' "$n")-$1" "$(git commit-tree "$tree" -p HEAD -m "$answer")"
}

mkdir -p openspec/specs/orders src tests docs
cat > openspec/specs/orders/spec.md <<'MD'
# orders

## Purpose
How a customer orders goods in the shop, and what an order costs in the end.

## Requirements

### Requirement: Delivery fee
The shop SHALL add a delivery fee of 5 dollars to an order.

#### Scenario: Small order
- **WHEN** a customer orders goods for 20 dollars
- **THEN** the customer pays 25 dollars

### Requirement: Free delivery
The shop SHALL deliver for free when the goods cost 50 dollars or more.

#### Scenario: Order at the limit
- **WHEN** a customer orders goods for 50 dollars
- **THEN** the delivery is free
MD
cat > src/delivery.mjs <<'JS'
// REQ-ORD-001 REQ-ORD-002
export const fee = (goods) => (goods >= 50 ? 0 : 5);
JS
cat > tests/delivery.test.mjs <<'JS'
// Covers: REQ-ORD-001, REQ-ORD-002
// SCN-ORD-001-1 SCN-ORD-002-1
import { fee } from "../src/delivery.mjs";
const same = fee(20) === 5 && fee(50) === 0;
console.log(same ? "the fee is right" : "the fee is wrong");
process.exit(same ? 0 : 1);
JS
run init
run adopt
commit "the shop"
moment no-change

# the plan
run new change free-delivery
moment new-change
change=openspec/changes/free-delivery
cat > $change/proposal.md <<'MD'
## Why
Many customers leave just below the limit for free delivery.

## What Changes
- Lower the limit for free delivery from 50 to 35 dollars.
- Show the missing amount in the cart.

## Out of scope
- The delivery fee itself.
MD
moment proposal
mkdir -p $change/specs/orders
cat > $change/specs/orders/spec.md <<'MD'
## MODIFIED Requirements

### Requirement: REQ-ORD-002 Free delivery
The shop SHALL deliver for free when the goods cost 35 dollars or more.

#### Scenario: SCN-ORD-002-1 Order at the limit
- **WHEN** a customer orders goods for 35 dollars
- **THEN** the delivery is free

## ADDED Requirements

### Requirement: REQ-ORD-003 Hint below the limit
The cart SHALL show how many dollars are missing for free delivery.

#### Scenario: SCN-ORD-003-1 Order below the limit
- **WHEN** the goods in the cart cost 30 dollars
- **THEN** the cart shows 5 dollars
MD
cat > $change/design.md <<'MD'
## Context
One function holds the limit.

## Decisions
- D1 The limit is one constant in `src/delivery.mjs`.

## Risks / Trade-offs
- None.
MD
cat > $change/tasks.md <<'MD'
## 1. Limit

- [ ] 1.1 Lower the limit in `src/delivery.mjs` and `tests/delivery.test.mjs` [REQ-ORD-002] Verify: `node tests/delivery.test.mjs`
- [ ] 1.2 Show the missing amount with `src/hint.mjs` and `tests/hint.test.mjs` [REQ-ORD-003] Verify: `node tests/hint.test.mjs`

## 2. Page

- [ ] 2.1 Name the new limit in `docs/shop.md` [REQ-ORD-002] Verify: `grep -q 35 docs/shop.md`
MD
moment planned
run handoff ask --change free-delivery --plan "plan free-delivery: 3 tasks. Approve?"
moment plan-question
run handoff resolve 1 --approve "yes"
moment plan-approved
commit "plan"

# the first task fails three times, and then it passes
run task start free-delivery/1.1
moment task-started
sed -i.bak 's/50/35/' tests/delivery.test.mjs && rm tests/delivery.test.mjs.bak
moment test-changed
fails task done free-delivery/1.1
moment verify-failed
fails task done free-delivery/1.1
fails task done free-delivery/1.1
moment failed-three-times
sed -i.bak 's/50/35/' src/delivery.mjs && rm src/delivery.mjs.bak
run handoff resolve 2 "the code still had the old limit"
moment failure-answered
run task done free-delivery/1.1
moment one-done

# a question in the middle of the second task
run task start free-delivery/1.2
cat > src/hint.mjs <<'JS'
// REQ-ORD-003
import { fee } from "./delivery.mjs";
export const missing = (goods) => (fee(goods) ? 35 - goods : 0);
JS
run handoff ask "Does the hint also show on the start page?"
moment task-question
run handoff resolve 3 "no"
moment question-answered
cat > tests/hint.test.mjs <<'JS'
// Covers: REQ-ORD-003
// SCN-ORD-003-1
import { missing } from "../src/hint.mjs";
process.exit(missing(30) === 5 ? 0 : 1);
JS
run task done free-delivery/1.2
moment two-done
commit "two tasks"

# a later edit makes the evidence of the first task stale
echo "// The shop looks at the limit once a year." >> src/delivery.mjs
run task start free-delivery/2.1
echo "Delivery is free from 35 dollars." > docs/shop.md
run task done free-delivery/2.1
moment evidence-stale
run task reverify free-delivery
moment reverified
run gate --strict
moment gate-passed
run handoff ask --change free-delivery "archive free-delivery?"
moment archive-question
run handoff resolve 4 --approve "yes"
moment archive-approved
run handoff write
run archive free-delivery
moment archived

mkdir -p "$(dirname "$out")"
git fast-export --all > "$out"
echo "recorded $n moments of spec-ctx $version in $out"
