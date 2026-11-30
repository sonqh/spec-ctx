#!/usr/bin/env bash
# REQ-GOV-015 a shim for the OpenSpec CLI. The shim directory goes first on the PATH.
# A call to openspec, or to npx with openspec or fission-ai in its arguments, writes a marker and exits 127.
# Any other npx call goes to the real npx.
#   fresh [dir]       remove the directory and its markers, then do setup. A run starts with fresh.
#   setup [dir]       make the shim directory, keep any marker, print its path, and add it to GITHUB_PATH when that is set
#   assert [dir]      exit 1 and name the calls when a marker exists
#   selftest          prove the shim with its own temp directories
# The marker directory is <dir>/markers. The default dir is $TMPDIR/specctx-no-openspec.
set -euo pipefail

default_dir() { printf '%s/specctx-no-openspec' "${TMPDIR:-/tmp}"; }

make_shim() {
  local dir=$1
  # a marker that an earlier call wrote stays, so a second setup never hides a call
  rm -rf "$dir/bin"
  mkdir -p "$dir/bin" "$dir/markers"
  # the real npx is the first one on the PATH that is not the shim
  cat > "$dir/bin/openspec" <<SHIM
#!/bin/sh
echo "openspec \$*" > "$dir/markers/openspec.\$\$"
echo "no-openspec: a call to openspec: \$*" >&2
exit 127
SHIM
  cat > "$dir/bin/npx" <<SHIM
#!/bin/sh
case "\$*" in
  *openspec*|*fission-ai*)
    echo "npx \$*" > "$dir/markers/npx.\$\$"
    echo "no-openspec: a call to npx: \$*" >&2
    exit 127 ;;
esac
PATH=\$(printf '%s' "\$PATH" | tr ':' '\n' | grep -vxF "$dir/bin" | paste -sd: -)
exec npx "\$@"
SHIM
  chmod +x "$dir/bin/openspec" "$dir/bin/npx"
}

assert_clean() {
  local dir=$1
  if [ -n "$(ls -A "$dir/markers" 2>/dev/null)" ]; then
    echo "no-openspec: fail: the shim saw a call to the OpenSpec CLI" >&2
    cat "$dir"/markers/* >&2
    exit 1
  fi
}

case "${1:-}" in
  fresh)
    dir=${2:-$(default_dir)}
    rm -rf "$dir"
    make_shim "$dir"
    printf '%s\n' "$dir/bin"
    ;;
  setup)
    dir=${2:-$(default_dir)}
    make_shim "$dir"
    printf '%s\n' "$dir/bin"
    [ -z "${GITHUB_PATH:-}" ] || printf '%s\n' "$dir/bin" >> "$GITHUB_PATH"
    ;;
  assert)
    assert_clean "${2:-$(default_dir)}"
    echo "no-openspec: ok, no call to the OpenSpec CLI"
    ;;
  selftest)
    dir=$(mktemp -d)
    trap 'rm -rf "$dir"' EXIT
    make_shim "$dir"
    # the shim of this script only. An inherited shim is out of the path for the three calls
    export PATH="$dir/bin:$(printf '%s' "$PATH" | tr ':' '\n' | grep -v 'specctx-no-openspec' | paste -sd: -)"
    if npx -y @fission-ai/openspec@latest --version >/dev/null 2>&1; then echo "no-openspec: selftest: npx openspec exited 0" >&2; exit 1; fi
    if openspec --version >/dev/null 2>&1; then echo "no-openspec: selftest: openspec exited 0" >&2; exit 1; fi
    n=$(ls "$dir/markers" | wc -l | tr -d ' ')
    [ "$n" = 2 ] || { echo "no-openspec: selftest: $n markers, want 2" >&2; exit 1; }
    if ( assert_clean "$dir" ) >/dev/null 2>&1; then echo "no-openspec: selftest: assert passed with markers" >&2; exit 1; fi
    # a marker that exists before a second setup survives it
    echo early > "$dir/markers/early"
    make_shim "$dir"
    [ -f "$dir/markers/early" ] || { echo "no-openspec: selftest: setup wiped a marker" >&2; exit 1; }
    rm -f "$dir"/markers/*
    # a plain npx call passes through. It may fail on a machine with no npx, so only a marker counts.
    rm -f "$dir"/markers/*
    npx --version >/dev/null 2>&1 || true
    assert_clean "$dir"
    echo "no-openspec: selftest ok"
    ;;
  *)
    echo "usage: no-openspec.sh fresh [dir] | setup [dir] | assert [dir] | selftest" >&2
    exit 2
    ;;
esac
