# Tasks

## 1. The record

- [x] 1.1 Write the scenarios of the flags, the exit codes, the actions, the rules, and the `After:` line in `tests/gov/compatibility.test.ts`, with the record in `tests/fixtures/compatibility/record.json`. [REQ-GOV-037] Verify: `bun run typecheck && bun test tests/gov/compatibility.test.ts`
- [x] 1.2 Record the JSON fields of each covered command but `gate` in `tests/fixtures/compatibility/record.json`, and compare them with real runs in `tests/gov/compatibility-json.test.ts`. [REQ-GOV-037] Verify: `bun run typecheck && bun test tests/gov/compatibility-json.test.ts --timeout 60000`

## 2. After change 113

After: 1, 113

- [ ] 2.1 Print one JSON object from `gate --json` in `src/cli/gate.ts`, with the scenarios in `tests/cli/gate-json.test.ts`, and record its fields in `tests/fixtures/compatibility/record.json` and `tests/gov/compatibility-json.test.ts`, and correct one line of `src/cli/help.ts`, `tests/fixtures/help-golden/pages.out`, and `tests/cli/gate.test.ts`. [REQ-CLI-021, REQ-GOV-037] Verify: `bun run typecheck && bun test tests/cli/gate-json.test.ts tests/cli/gate.test.ts tests/gov/compatibility-json.test.ts --timeout 60000`
- [x] 2.2 Record the config keys in `tests/fixtures/compatibility/record.json`, and compare them in `tests/gov/compatibility.test.ts`. [REQ-GOV-037] Verify: `bun run typecheck && bun test tests/gov/compatibility.test.ts`

## 3. The page

- [ ] 3.1 Write the promise in `docs/compatibility.md`, link it from `docs/reference.md`, record the choices of the owner in `decisions/ADR-016-many-agents-one-repo.md`, and compare it with the record in `tests/gov/compatibility.test.ts`. [REQ-GOV-036] Verify: `bun run build && bun scripts/lint/md.ts docs/compatibility.md docs/reference.md && bun test tests/gov/compatibility.test.ts tests/gov/reference-moved.test.ts`
