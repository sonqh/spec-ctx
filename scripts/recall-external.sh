#!/usr/bin/env bash
# REQ-STAT-014 REQ-STAT-021 run the external recall benchmark (change 085/D8).
# It clones each repo of bench/recall/external-*.json at its pinned commit into a temp dir, prepares it, and checks the labels.
# Then it runs `context` on each labelled task in a copy with no config and no IDs. It exits 1 when that finds too little.
# Last it runs scripts/recall.mjs on all of them. It never pushes. It removes the temp dir on exit. It needs the network for the clones.
# --check stops before recall.mjs, so it writes no report. --only takes one repo, for example `--only spek`.
set -euo pipefail
unset SPECCTX_RERUN

usage() {
  echo "usage: recall-external.sh [--check] [--only <name>] [--out <dir>] [--date <yyyy-mm-dd>]"
}

root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/docs/metrics"
date=$(date +%F)
check=0
only=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h | --help) usage; exit 0 ;;
    --check) check=1; shift ;;
    --out | --date | --only)
      [ $# -ge 2 ] || { usage >&2; exit 2; }
      case "$1" in --out) out=$2 ;; --date) date=$2 ;; *) only=$2 ;; esac
      shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done

if [ -n "$only" ]; then files=("$root/bench/recall/external-$only.json"); else files=("$root"/bench/recall/external-*.json); fi
[ -f "${files[0]}" ] || { echo "recall-external.sh: no file bench/recall/external-${only:-*}.json" >&2; exit 2; }

(cd "$root" && bun run build >/dev/null)

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
field() {
  node -e 'const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); process.stdout.write(String(d[process.argv[2]] || ""))' "$1" "$2"
}

run=()
short=0
for f in "${files[@]}"; do
  name=$(basename "$f" .json)
  url=$(field "$f" url)
  commit=$(field "$f" commit)
  [ -n "$url" ] && [ -n "$commit" ] || { echo "recall-external.sh: $f needs url and commit" >&2; exit 2; }
  dir="$work/$name"
  git init --quiet "$dir"
  git -C "$dir" remote add origin "$url"
  git -C "$dir" fetch --quiet --depth 1 origin "$commit"
  git -C "$dir" checkout --quiet FETCH_HEAD
  at=$(git -C "$dir" rev-parse HEAD)
  [ "$at" = "$commit" ] || { echo "recall-external.sh: $name is at $at, not $commit" >&2; exit 2; }
  ls "$dir" | grep -qi '^licen[cs]e' || { echo "recall-external.sh: $name has no LICENSE file. Pick a repo with a license" >&2; exit 2; }
  cp -R "$dir" "$dir-raw"
  node "$root/scripts/recall-external.mjs" --prepare --labels "$f" --root "$dir" >/dev/null
  node "$root/scripts/recall-external.mjs" --check --labels "$f" --root "$dir"
  # each repo runs, also after one that is under the target
  code=0
  node "$root/scripts/recall-external.mjs" --names --labels "$f" --root "$dir" --raw "$dir-raw" || code=$?
  if [ "$code" = 1 ]; then short=1; elif [ "$code" != 0 ]; then exit "$code"; fi
  run+=(--labels "$f" --root "$dir")
done

[ "$check" = 1 ] && exit "$short"
# recall.mjs names its files recall-<date>. The external report keeps its own name.
mkdir -p "$work/out" "$out"
node "$root/scripts/recall.mjs" "${run[@]}" --out "$work/out" --date "$date"
for ext in md json; do
  cp "$work/out/recall-$date.$ext" "$out/recall-external-$date.$ext"
done
exit "$short"
