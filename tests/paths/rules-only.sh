#!/usr/bin/env bash
# Covers: REQ-SCH-005, REQ-ADOPT-009
# SCN-SCH-005-1 the rules that init --schema merges sit in openspec/config.yaml under rules and operations,
# and the schema line stays spec-driven. No OpenSpec process runs. The schema copy went in 025 (ADR-006 item 8).
set -euo pipefail
here=$(cd "$(dirname "$0")/../.." && pwd)
[ -f "$here/dist/cli.js" ] || (cd "$here" && bun run build >/dev/null)
specctx="node $here/dist/cli.js"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
$specctx init --schema >/dev/null
cfg=openspec/config.yaml
# init leaves the stock schema in place. Only the merged rules and operations carry the ID instructions.
grep -q '^schema: spec-driven$' $cfg || { echo "the schema line is not spec-driven"; head -3 $cfg; exit 1; }
[ ! -d openspec/schemas ] || { echo "init --schema installed a schema folder"; exit 1; }
node -e '
const fs = require("fs");
const text = fs.readFileSync(process.argv[1], "utf8");
// the YAML is flat: a top key, a second level key, and "- " items. A tiny reader keeps the script free of a YAML package.
const sections = {};
let top = null, sub = null;
for (const line of text.split("\n")) {
  let m;
  if ((m = /^([a-z_]+):/.exec(line))) { top = m[1]; sub = null; sections[top] ??= {}; }
  else if (top && (m = /^  ([a-z_]+):/.exec(line))) { sub = m[1]; sections[top][sub] ??= []; }
  else if (top && sub && (m = /^ +- (.*)$/.exec(line))) sections[top][sub].push(m[1]);
}
const has = (items, s, what) => { if (!(items ?? []).some((x) => x.includes(s))) { console.error("no " + what + " item names " + s); process.exit(1); } };
has(sections.rules?.specs, "specctx id new", "rules.specs");
has(sections.rules?.tasks, "Verify:", "rules.tasks");
has(sections.operations?.apply, "Close each task only with", "operations.apply");
has(sections.operations?.apply, "task done", "operations.apply");
console.log("rules: specs " + sections.rules.specs.length + ", tasks " + sections.rules.tasks.length + ", apply " + sections.operations.apply.length);
' $cfg
echo "rules-only: the merged config carries the rules, with no OpenSpec process"
