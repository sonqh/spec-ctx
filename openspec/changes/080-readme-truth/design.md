## Context

`README.md` has 285 lines. It leads with IDs and the loop, and it holds detail that a new reader does not need yet. The owner brief of 2026-12-01 asks for a benefit-first introduction for an engineer who found spec-ctx on the OpenSpec community page. ADR-014 decisions 6 and 7 name the four outcomes in order. Tests in `tests/gov/` guard the README, and so do REQ-GOV-006, REQ-GOV-011, REQ-GOV-012, REQ-GOV-014, REQ-DIST-012, and REQ-STAT-010. The lint goldens `tests/fixtures/lint-golden/spec-ctx/README.md.*` read a frozen copy under `tests/fixtures/lint-corpus/spec-ctx/`. A new README changes no golden.

## Decisions

- D1 The headline says what the agent gets for one task and that the task is proved done. Stable IDs come in the first table as the means. The README never calls spec-ctx an ID tool, a token optimizer, a replacement for OpenSpec, or an orchestration framework. This follows ADR-014 decisions 6 and 7.
- D2 The order follows the reader. First what you get, then the evidence, why it exists, the quickstart, and one story of six clips. Then how it works, agent and CI, documentation, and limits. One table of four rows holds the outcomes and the before and after. This follows ADR-014 decision 7.
- D3 The README says "Listed in the OpenSpec Community" and links the page. It says that spec-ctx complements OpenSpec and that it is an independent project that OpenSpec does not endorse. It never says official support, certification, or partnership. This follows ADR-014 decision 8.
- D4 `## Measured` stays in the README, because `stats --write` sets its path line and total row (REQ-STAT-010, `src/stats/merge.ts`). It follows the outcomes. It explains `context_ratio` as "a task bundle averaged about 1.1 percent of all spec text in this repository". It says that the numbers are self-reported, that they are no benchmark, and that they are no claim about tokens, cost, or accuracy. It leaves out the cycle time. It adds the dogfood fact of about 3 seconds from `init` to the first `context` on a fresh OpenSpec 2.2.0 project.
- D5 The try-it block moves to `docs/getting-started.md` under `## Try it on a toy project`, with its markers, so the guide holds one more section and no new file exists. `tests/gov/try-readme.test.ts` reads the guide. REQ-GOV-012 is MODIFIED. The block stays retrieval only and runs on 0.6.0.
- D6 The Mermaid graph with the `related` example, the `specctx-run` skill and its aliases, the Action security boundary, and the journal detail move to `docs/reference.md`. The README links each one. REQ-DIST-012 is MODIFIED, and `tests/action/rerun-docs.sh` reads the reference section. The reference already holds the trust labels, the budget, and the baseline.
- D7 The six clips stay as one story under `## See it work`, each with a heading, the clip, and one `You see:` line. `tests/gov/demo.test.ts` still reads the step 4 numbers from the README. REQ-GOV-008 does not change. REQ-GOV-013 says that `scripts/try.sh` runs this story.
- D8 The Quickstart says which commands write files. `init --all` writes `spec-ctx.toml`, the templates, the skills under `.claude/skills` and `.agents/skills`, merges `openspec/config.yaml`, and edits `.gitignore`. `adopt` rewrites spec headers and writes `adopt-report.md`. The README names no agent beyond what the code proves: the skill directories. REQ-GOV-014 is MODIFIED.
- D9 The README says what works on 0.6.0 (`init`, `adopt`, `context`, `query`, `related`, `bundle`, and the task loop) and what needs 0.7 (`new change`, `archive`, no OpenSpec CLI for `gate`). It says that a passing Verify proves the configured check passed. No requirement pins the 0.6.0 line, because the release removes it. REQ-GOV-019 pins the caveats of the evidence. This creates no ADR.
- D10 REQ-GOV-016 and REQ-GOV-017 stay as new requirements with new text. REQ-GOV-018 stays retired.

## Risks / Trade-offs

- The 0.6.0 line is false after the release of 0.7.0. No test pins it. The release commit removes it, and `docs/verification/080.md` says so.
- The README links the community page by its commit URL. A later page change may move line 37. The page URL stays valid.
- The README test counts lines. A later edit that adds a section must remove another.
- The claim that the loop commands run on 0.6.0 rests on a manual run in a scratch directory, because no test reaches the network.
- Moving the Action boundary to the reference makes the README a link to it. A reader of the README alone sees the link and no bullets.
