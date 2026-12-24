## Context

`gate --rerun` runs each task that is closed at HEAD and open at the merge base with `base` (REQ-VER-005). The job gives `origin/main` as the base. `.github/workflows/upstream.yml` already uses a cache entry as the record that a version passed (REQ-GOV-025).

## Decisions

- D1 The record is a cache entry with the head commit of the pull request. Its key is the digest, the run ID, and the attempt. The job restores the newest entry whose key starts with the digest. GitHub keeps the entries of one pull request apart from the others. The job needs no new permission. This follows ADR-016, job 3.
- D2 The digest is a hash of the base branch and of `git ls-tree -r HEAD` without the paths of REQ-GOV-033. In a pull request HEAD is the merge with the base branch, so new code on `main` gives a new digest. The list names what is not code, so a new folder counts as code. This follows ADR-008 item 5.
- D3 `scripts/ci-green.mjs digest <base branch>` prints the digest. `scripts/ci-green.mjs base <file> <default>` prints the base, and it says on stderr why. A test runs both in a temp repository. This follows ADR-003.
- D4 For each task that is ticked in the green commit, the set of its ticked lines must be equal in HEAD. An archive moves the file and keeps the lines. `check --strict` does not see a new Verify in an archived task, so the script must see it. This follows ADR-004.
- D5 The script compares the four values of the evidence that the rerun reads: `kind`, `verify.command`, `verify.exit`, and `cwd`. A reverify writes new times and hashes only, so it keeps the green base. A file that is gone or not valid JSON gives the full run. This follows ADR-004.
- D6 The job saves a record after each green `rerun`, with no `always()`. A green run holds for all earlier tasks too, because its base was green. So the newest record is right, and a force push costs one full run. This follows ADR-008 item 5.
- D7 The test jobs do not change. Many tests read the docs and the specs. When `scripts/ci-changes.sh` prints `code=false`, the test jobs do not run, so the script gives the full base. This follows ADR-016, job 3.
- D8 The green commit must contain the default base. Otherwise the tasks that `main` closed later count as tasks of this pull request. A merge of `main` costs one full run. This follows ADR-008 item 5.

## Lanes

One agent does the work. The workflow needs the script.

## Risks / Trade-offs

- A Verify of an old task that reads a doc does not run again after a push that changes only this doc. The spec gate and the test jobs still run.
- A test that fails at times shows itself less often. The red run of `b0953df` was a push with no code, and this change skips it.
- Bun has no fixed version in CI. A new version does not change the digest. The test jobs still use it.
- GitHub deletes an entry after 7 days with no use. Then the next run is full.
- Code of a pull request can write a false record for this pull request only. It can also change the workflow, as today.
- Only a real pull request proves the cache steps. A local test reads their text. The first pull request with this change gives the real times.
