#!/usr/bin/env bash
# Covers: REQ-DIST-005, REQ-DIST-008
# Runs the action script on this repository, then on a temp copy with a planted dangling ref.
set -euo pipefail
here=$(cd "$(dirname "$0")/../.." && pwd)
# a rerun of a Verify command inside the action inherits its inputs. Start from none, so the runs below set every input.
unset INPUT_RERUN INPUT_BASE INPUT_STRICT INPUT_VERSION INPUT_SPECCTX
[ -f "$here/dist/cli.js" ] || (cd "$here" && bun run build >/dev/null)
grep -q 'using: composite' "$here/action.yml"
for input in version strict rerun base; do grep -q "^  $input:" "$here/action.yml"; done
grep -q 'default: latest' "$here/action.yml"

export INPUT_SPECCTX="node $here/dist/cli.js"
export SPECCTX_ACTION_PATH="$here"

# SCN-DIST-005-1 on a clean tree the gate passes
(cd "$here" && bash action/run.sh >/dev/null)
echo "ok: the action passes on a clean tree"

# a dangling ref fails the check step
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -R "$here/openspec" "$here/decisions" "$here/spec-ctx.toml" "$work/"
printf '# ADR-900 Bad\n\nThe tool reads the file.\n\nRefs: REQ-NOPE-001\n' > "$work/decisions/ADR-900-bad.md"
set +e
out=$(cd "$work" && INPUT_STRICT=false bash "$here/action/run.sh" 2>&1)
code=$?
set -e
[ "$code" != 0 ] || { echo "the action passed with a dangling ref"; exit 1; }
echo "$out" | grep -q "dangling-ref  REQ-NOPE-001" || { echo "the failure was not the dangling ref"; echo "$out"; exit 1; }
# SCN-DIST-008-2 a github: version goes to npx unchanged. A fake npx records the calls.
fake="$work/bin"
mkdir -p "$fake"
cat > "$fake/npx" <<'NPX'
#!/usr/bin/env bash
echo "npx $*" >> "$NPX_LOG"
echo "check: ok"
NPX
chmod +x "$fake/npx"
export NPX_LOG="$work/npx.log"
(cd "$work" && PATH="$fake:$PATH" INPUT_SPECCTX="" INPUT_VERSION="github:sonqh/spec-ctx#main" bash "$here/action/run.sh" >/dev/null)
grep -q "^npx -y github:sonqh/spec-ctx#main gate --strict$" "$NPX_LOG" || { cat "$NPX_LOG"; exit 1; }
: > "$NPX_LOG"
(cd "$work" && PATH="$fake:$PATH" INPUT_SPECCTX="" INPUT_VERSION="0.1.0" bash "$here/action/run.sh" >/dev/null)
grep -q "^npx -y spec-ctx@0.1.0 gate --strict$" "$NPX_LOG" || { cat "$NPX_LOG"; exit 1; }
echo "ok: the version input takes an npm version or a github: spec"
bash "$here/tests/action/rerun.sh" >/dev/null
bash "$here/tests/action/rerun-job.sh" >/dev/null
bash "$here/tests/action/rerun-docs.sh" >/dev/null
echo "ok: the rerun input, the CI job, and the docs"
# SCN-DIST-014-1 and SCN-DIST-014-2 a description with ": " or "${{" must be quoted
bash "$here/tests/action/yaml-quotes.sh" "$here/action.yml" >/dev/null
printf 'inputs:\n  rerun:\n    description: Run it. On push, pass base: the commit before the push.\n' > "$work/plain.yml"
if bash "$here/tests/action/yaml-quotes.sh" "$work/plain.yml" >/dev/null; then echo "a plain scalar with ': ' passed"; exit 1; fi
printf 'inputs:\n  rerun:\n    description: "On push, pass ${{ github.event.before }} as base."\n' > "$work/expr.yml"
if bash "$here/tests/action/yaml-quotes.sh" "$work/expr.yml" >/dev/null; then echo "a quoted description with an expression passed"; exit 1; fi
echo "ok: action.yml has no expression in a description, and a plain scalar or an expression fails"
echo "selftest: the action passes clean and fails on a finding"
