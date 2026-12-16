## Context

Change 078 built ID kinds on branch `feat/0.8-record-model`. Its archive is at commit `fcba275` of that branch. Its code diff is `914bbb7^..fcba275` under `src/` and `tests/`. A plain apply fails on `src/config.ts`. A three way merge applies all 26 files to `main` at `d7889ce` with no conflict. Since the 078 base, `main` changed `config.ts`, `check.ts`, `hints.ts`, and `commands.ts`. The branch also holds change 079, which ADR-014 parks. Nothing of 079 comes along.

The branch holds IDs that `main` does not know (ADR-014, consequences). 078 owns REQ-IDX-016 to REQ-IDX-018 and REQ-CHK-022 to REQ-CHK-024. 079 owns REQ-IDX-019, REQ-IDX-020, REQ-CHK-025, REQ-QRY-031, and REQ-QRY-032. This change keeps the IDs of 078 and allocates the guard above the branch, as REQ-IDX-021.

## Decisions

- D1 Port, do not rewrite. Each task applies the part of the 078 diff that it names with `git apply -3`, then adapts it to `main`. The requirement text of 078 stays, so the IDs keep one meaning on both branches. The 078 design holds the reasons for the config keys, the site shapes, the `Kind` type, and the site rule. This record does not repeat them. Refs: REQ-IDX-016, REQ-IDX-017, REQ-IDX-018, REQ-CHK-022, REQ-CHK-023, REQ-CHK-024.
- D2 The guard covers all of `openspec/`, and both site shapes. ADR-014 names a heading site under `openspec/specs/`. A change delta becomes a main spec at archive, so `openspec/changes/` needs the same rule. A title site in a spec file reads the capability header, which upstream owns too. One folder rule is simpler than a rule for each shape. Refs: REQ-IDX-021, ADR-014.
- D3 The guard has two parts. The config refuses a `files` glob that starts with `openspec/`, with one ConfigError line. That catches the intent early. The scan skips every file under `openspec/` for a declared kind. That covers a kind with no `files` key and a broad glob such as `**/*.md`. A `Refs:` line in a spec may still name a declared ID. Upstream reads it as plain text. Refs: REQ-IDX-021, REQ-DIST-009.
- D4 IDs. `id new` takes the highest number plus one, so it never hands out the IDs of 079. The guard takes REQ-IDX-021 by hand, above the branch. `decisions/retired-ids.md` gains the four IDS-007 rows that 078 retired. It also gains the 079 IDs: REQ-IDX-019, REQ-IDX-020, REQ-CHK-025, REQ-QRY-031, REQ-QRY-032, and their 21 scenarios. ADR-014 parks 079, and it takes new IDs from `main` when it returns. One ID keeps one meaning. Refs: REQ-IDX-021, ADR-002, ADR-014.
- D5 The contract test. Task 1.2 proves the guard. Task 4.1 runs the five compare scripts of the weekly workflow for 2.2.0 and the npm latest version: validate, archive, planning, replay, and `upstream-check`. They declare no kind, so they show only that no writer regressed. A failure stops the change. Refs: REQ-IDX-021, ADR-014.
- D6 Cost and parity. `scripts/build-time.mjs` builds the engine of `d7889ce` in a temp worktree. It runs `build` of the old and the new engine in turn on this repository, 10 times each. It fails when the ratio of the medians passes 1.10. Runs in turn put machine noise on both sides. A first run on the plan tree gave 460 ms and 402 ms. The parity goldens must hold, as for 078. Refs: REQ-IDX-017.
- D7 The journal keeps REQ, SCN, and ADR IDs only. `src/journal/query.ts` and `src/journal/report.ts` drop a declared ID, so `context FR-012` records an empty ask. REQ-JRN-011 and REQ-JRN-016 stay as they are. This repository declares no kind, so the measures of ADR-010 do not move. A later change can add declared IDs to the journal. Refs: REQ-JRN-011, REQ-JRN-016, ADR-010.

## Risks / Trade-offs

- A project that keeps its own IDs inside `openspec/` gets no declared kind there. That is the point of ADR-014. The config error names the rule.
- The 078 code is two weeks older than `main`. Changes 080 to 089 touched `check.ts`, `hints.ts`, `config.ts`, and `commands.ts`. The three way merge holds, but each task runs the full suite.
- The guard ends the level 2 section reset of 078 for files under `openspec/`. No declared kind reads those files now.
- A file symlink outside `openspec/` that points into it passes the folder rule. The scan reads the path, not the target. The risk is low, and `docs/reference.md` names it.
- A declared `pattern` with heavy backtracking can slow the build. `docs/reference.md` names the cost.
- The branch keeps its own copy of 078. A later merge of the branch into `main` meets two copies. 079 restarts from `main` when it returns.
