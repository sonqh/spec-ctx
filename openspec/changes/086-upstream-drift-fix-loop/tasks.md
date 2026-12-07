## 1. Guard and run record

- [ ] 1.1 Add `scripts/drift-guard.mjs` and `tests/gov/drift-guard.test.ts`. The script reads a unified diff on stdin or from a path. It rejects the paths of design D4 and a deleted test file. It prints one line per rejected path. [REQ-GOV-030] Verify: `bun run typecheck && bun test tests/gov/drift-guard.test.ts`
- [ ] 1.2 Add `schemas/drift-run.schema.json` and `tests/gov/drift-run-schema.test.ts` with a valid and an invalid sample record. [REQ-GOV-031] Verify: `bun run typecheck && bun test tests/gov/drift-run-schema.test.ts`

## 2. Agent wrapper and prompt

- [ ] 2.1 Add `scripts/drift-agent.mjs` and `tests/gov/drift-agent.test.ts`. It reads `DRIFT_AGENT`, builds the headless command with a turn cap of 30, and writes the run record of design D6. The test uses a fake agent command and checks a `null` cost when the harness reports none. [REQ-GOV-029, REQ-GOV-031] Verify: `bun run typecheck && bun test tests/gov/drift-agent.test.ts`
- [ ] 2.2 Write `.github/drift-fix/prompt.md`. It names the compare output as data, the files the agent may edit, the gate to run, and the diagnosis format. Lint it. [REQ-GOV-029] Verify: `node dist/cli.js lint tells --baseline 0 .github/drift-fix/prompt.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation .github/drift-fix/prompt.md`

## 3. The workflow

- [ ] 3.1 Add `.github/workflows/drift-fix.yml` with the jobs `reproduce`, `agent`, and `propose` of design D2 and D8. Add `tests/gov/drift-fix-workflow.test.ts` for SCN-GOV-028-1, SCN-GOV-028-2, SCN-GOV-029-1, SCN-GOV-029-2, and SCN-GOV-030-3. [REQ-GOV-028, REQ-GOV-029, REQ-GOV-030] Verify: `bun run typecheck && bun test tests/gov/drift-fix-workflow.test.ts tests/gov/upstream-workflow.test.ts`

## 4. Eval set

- [ ] 4.1 Add `bench/drift/` with at least 5 cases from the goldens of change 084, and `scripts/drift-eval.mjs` with `--dry-run`. Add `tests/gov/drift-eval.test.ts`. [REQ-GOV-031] Verify: `bun run typecheck && bun test tests/gov/drift-eval.test.ts && node scripts/drift-eval.mjs --dry-run`

## 5. Close

- [ ] 5.1 Add a section to `docs/upstream.md` on the drift fix workflow, its switch, its secret, and its cost. Add the `## Unreleased` entry to `CHANGELOG.md`. Write `docs/verification/086.md`. Lint the three files. [REQ-GOV-028, REQ-GOV-031] Verify: `bun test tests/gov/upstream-docs.test.ts && node dist/cli.js lint tells --baseline 0 docs/upstream.md CHANGELOG.md docs/verification/086.md && node dist/cli.js lint ste --baseline 0 --disable synonym-rotation docs/upstream.md CHANGELOG.md docs/verification/086.md`
- [ ] 5.2 Run the full local gate. [REQ-GOV-028] Verify: `bun run ci:local`
