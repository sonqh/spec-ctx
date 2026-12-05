#!/usr/bin/env bash
# REQ-STAT-014 run the external recall benchmark (change 085/D8).
# It clones each repo of bench/recall/external-*.json at its pinned commit into a temp dir, prepares it, and checks the labels.
# Then it runs scripts/recall.mjs on all of them. It never pushes. It removes the temp dir on exit. It needs the network for the clones.
set -euo pipefail
unset SPECCTX_RERUN

usage() {
  echo "usage: recall-external.sh [--check] [--out <dir>] [--date <yyyy-mm-dd>]"
}

root=$(cd "$(dirname "$0")/.." && pwd)
out="$root/docs/metrics"
date=$(date +%F)
check=0
while [ $# -gt 0 ]; do
  case "$1" in
    -h | --help) usage; exit 0 ;;
    --check) check=1; shift ;;
    --out | --date)
      [ $# -ge 2 ] || { usage >&2; exit 2; }
      if [ "$1" = "--out" ]; then out=$2; else date=$2; fi
      shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done

files=("$root"/bench/recall/external-*.json)
[ -f "${files[0]}" ] || { echo "recall-external.sh: no bench/recall/external-*.json file" >&2; exit 2; }

(cd "$root" && bun run build >/dev/null)

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
field() {
  node -e 'const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")); process.stdout.write(String(d[process.argv[2]] || ""))' "$1" "$2"
}

run=()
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
  node "$root/scripts/recall-external.mjs" --prepare --labels "$f" --root "$dir" >/dev/null
  node "$root/scripts/recall-external.mjs" --check --labels "$f" --root "$dir"
  run+=(--labels "$f" --root "$dir")
done

[ "$check" = 1 ] && exit 0
# recall.mjs names its files recall-<date>. The external report keeps its own name.
mkdir -p "$work/out" "$out"
node "$root/scripts/recall.mjs" "${run[@]}" --out "$work/out" --date "$date"
for ext in md json; do
  cp "$work/out/recall-$date.$ext" "$out/recall-external-$date.$ext"
done
