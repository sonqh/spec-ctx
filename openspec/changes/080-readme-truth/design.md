## Context

`README.md` holds the loop first and retrieval late. It follows the 0.7 plan of ADR-011. ADR-014 (proposed) moves the product to a companion for OpenSpec projects. Tests in `tests/gov/` guard the README, and so do REQ-GOV-006, REQ-GOV-011, REQ-GOV-012, and REQ-GOV-014. The lint goldens `tests/fixtures/lint-golden/spec-ctx/README.md.*` read a frozen copy of the README under `tests/fixtures/lint-corpus/spec-ctx/`. A new README changes no golden.

## Decisions

- D1 The README order follows the 7 questions of a README reader. They are: what it is, one example, the same on your repo, what it adds, how it finds context, proof, then the loop skill. Retrieval comes first. This follows ADR-014 decisions 6 and 7.
- D2 The try-it block keeps its markers and its toy project, and it shows retrieval only: `init --all`, `adopt`, `query`, `bundle`, and `context`. The first `src/login.ts` carries `// REQ-UA-002`, so `context` shows the code file. The loop lines and the `status` note move to `## The optional loop skill`. A test runs the block with the local CLI and checks the output of `context`. The same block ran on `spec-ctx@0.6.0` in a scratch directory, which is what `npx` installs today. This follows ADR-014 decisions 6 and 7 and creates no ADR.
- D3 The six clips and their numbered headings stay. REQ-GOV-008 and `tests/gov/demo.test.ts` pin their names and the numbers of step 4. The section moves after the retrieval sections and says which clips show retrieval. This follows ADR-014 decision 7.
- D4 The tagline is the line of ADR-014 decision 1. The README says that spec-ctx is an independent project that OpenSpec lists under Community projects and does not endorse. It never says official support. This follows ADR-014 decision 8.
- D5 The old `## The problem` section folds into the table of `## What spec-ctx adds`. The old `## Quickstart` goes. Its loop commands move to `## The optional loop skill`. The links to `docs/getting-started.md` and `docs/reference.md` and the note that `adopt --dry-run` exits 1 move under `## Try it on your own repo`. A new `## Limits` section sits before `## Measured`. It holds the CLI line, no LLM, no daemon, no server, the 0.6.0 line, and what spec-ctx does not do. REQ-ADOPT-006 stays true, because the README still shows the fresh path and the existing path. This follows ADR-014 decision 7.
- D6 Four MODIFIED blocks keep every scenario title: REQ-GOV-006, REQ-GOV-012, REQ-GOV-013, and REQ-GOV-014. REQ-GOV-013 says that `scripts/try.sh` runs the story of the demo clips, not of the README block. REQ-GOV-012 drops `SPECCTX_OPENSPEC`, which has no effect since 0.7. Two ADDED requirements hold the new claims: REQ-GOV-016 and REQ-GOV-017. The undo of `adopt` lives in REQ-GOV-014. REQ-GOV-018 is out, because the 0.6.0 line is a plain fact that goes false at the release and needs no requirement. A new test file `tests/gov/readme-truth.test.ts` covers them. This creates no ADR.
- D7 The Status section drops the OpenSpec#2157 claim and links the community page and its source commit. It keeps the OpenSpec#1967 line. The 0.6.0 line and the undo of `adopt` come from `docs/dogfood/openspec-companion.md`. This follows ADR-014 decisions 5 and 8.

## Risks / Trade-offs

- The 0.6.0 line is false after the release of 0.7.0. No test pins it. The release commit must remove it, and `docs/verification/080.md` says so.
- The README links the community page by its commit URL. A later page change may move line 37. The page URL stays valid.
- The try-it block runs retrieval only, so a reader sees no task close. The loop skill section shows the loop.
- The claim that the block runs on 0.6.0 rests on one manual run in a scratch directory. No test reaches the network.
