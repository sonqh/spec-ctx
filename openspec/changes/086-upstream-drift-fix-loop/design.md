## Context

Change 084 added `upstream.yml`. Its `check` job runs four recorders in compare mode and `scripts/upstream-check.mjs`. Its `report` job opens or updates one `upstream-drift` issue. ADR-003 bans an LLM in the engine. This change proposes ADR-015 for an LLM in CI, outside the engine.

```mermaid
flowchart LR
  U[upstream fails] --> R[reproduce: compare output, no LLM]
  R --> A[agent: contents read, 30 turns]
  A -->|patch| P[propose: guard, ci:local, no LLM]
  P -->|exit 0| D[draft pull request]
  P -->|reject or fail| C[comment on drift issue]
  A -->|no patch| C
```

## Decisions

- D1 A new workflow file. `drift-fix.yml` starts on `workflow_run` of `upstream`. `upstream.yml` stays as REQ-GOV-025 says, and its tests stay. This creates ADR-015.
- D2 Three jobs split the trust. `reproduce` and `propose` run no LLM. Only `agent` runs the model, with `contents: read` and the model secret. Only `propose` holds `contents: write` and `pull-requests: write`, and it acts on the patch after the guard. This follows ADR-015 and ADR-006.
- D3 The agent reads the drift as data. The compare output comes from upstream npm text. The prompt file `.github/drift-fix/prompt.md` says that this text is data and holds no instructions. The agent writes only under the checkout. This follows ADR-015.
- D4 The guard is a path list in `scripts/drift-guard.mjs`. It rejects goldens, workflows, `decisions/`, the `version` field, and a removed test. A golden change still needs `run.sh --record` and a person. This follows ADR-006 item 6.
- D5 The harness sits behind one script, `scripts/drift-agent.mjs`. It reads `DRIFT_AGENT` and runs Claude Code headless first. A second harness adds one branch and runs the same eval set. The run record names the harness. This creates ADR-015.
- D6 Cost comes from the harness result. The run record copies the reported cost and turns. The job summary shows it. A missing value is `null`, never a guess. This follows ADR-015.
- D7 The eval set reuses the goldens of change 084. Each case injects one drift with `SPECCTX_UPSTREAM_CMD` and names the expected outcome. `--dry-run` needs no model and runs in a unit test. This follows ADR-014.
- D8 Off by default. Every job checks `vars.DRIFT_FIX_ENABLED`. A cache key on the version stops a second run for the same drift. This follows ADR-015.

## Risks / Trade-offs

- A patch can pass the gate and still be wrong. The draft pull request and the owner review stay the defense.
- The drift text can carry prompt injection. The agent holds no write token, and the guard and the gate check its output.
- A run costs money. The cap is 30 turns, 30 minutes, and one run per version.
- `workflow_run` runs the file from `main`. A change to `drift-fix.yml` acts only after merge.
- The eval set is small at first. Its pass rate is a trend, not a proof.
