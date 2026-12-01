## Context

ADR-014 sets the contract C1 to C7 and the weekly test. Four recorder scripts record the goldens of the pinned 2.2.0 and have no compare mode. REQ-GOV-015 and `scripts/no-openspec.sh` keep the default CI path free of OpenSpec. Change 082 added the opt in `[gate] openspec`.

## Decisions

- D1 The seven contract items live in one capability, `spec-governance`. It already holds REQ-GOV-015 and the README rules, and ADR-014 is a governance decision. A new capability `upstream` would split one topic over two files. This follows ADR-014.
- D2 A shared module `scripts/upstream-lib.mjs` parses `--compare --version <v>` and builds the command. `SPECCTX_UPSTREAM_CMD` replaces `npx -y @fission-ai/openspec@<v>`. Tests set it to a fake script. The name differs from `SPECCTX_OPENSPEC` of REQ-DIST-021, which only `src/cli/upstream.ts` reads. This follows ADR-014.
- D3 Compare mode builds the same object that `--record` writes, then diffs it against the stored file in memory. It never writes. Replay compare skips each case of `known-diffs.json`. This follows ADR-014.
- D4 `scripts/upstream-check.mjs` covers C1, C5, and C7 at run time. It runs the spec-ctx writers in a temp dir, then upstream `validate --all --strict` and `status --change`. It is the only new script that starts upstream besides the recorders. This follows ADR-014.
- D5 C7 is also a static test with no upstream. `scripts/upstream-keys.json` holds the keys that upstream defines, from `project-config.ts`. The weekly run cannot read that set at run time, so a human updates the file on a drift issue. This follows ADR-014.
- D6 `upstream.yml` remembers a passed version with a cache entry keyed `upstream-pass-<version>`. It needs no repo write. A cache entry may expire, and then the next run only repeats the check. This follows ADR-014.
- D7 A failure step uses `actions/github-script@v7` with `issues: write` and `github.context.repo`. It lists open issues with the label `upstream-drift`, comments on the first, or creates one. It never names another repository. This follows ADR-014.
- D8 `no-openspec-wire.test.ts` names `scripts/upstream-check.mjs` and `.github/workflows/upstream.yml` as allowed callers. The spec says so in REQ-GOV-015. This follows ADR-011.
- D9 The page `docs/upstream.md` holds the contract table of REQ-GOV-021 and the both CLIs guidance. One page keeps the table next to the report steps. This follows ADR-014.

## Risks / Trade-offs

- A matrix run costs about 130 `npx` calls for each version. Free standard runners absorb it on a public repo. The owner decides if it stays.
- The key list of D5 can lag upstream. The weekly `status` run catches a reject, not an unknown key that upstream ignores.
- The cache early stop can skip a rerun after an upstream republish of the same version. That case is rare.
- A fake command proves the wiring, not upstream. Only the weekly run proves the contract.
