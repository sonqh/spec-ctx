# Local examples and task results

## Context

Today a developer asks for one task. The graph follows explicit links, keeps source locations and gives local requirements the first part of a character budget. The agent can inspect omitted blocks and find tests through `Covers:` tags. A Verify run records the command, exit, input hashes and output digest. Grouped reverify detects input changes across the run. Keep these properties.

Consider a task to bound a parser. The agent needs one routine from a local checkout, the test for a malformed record and peak memory for a given workload. It currently has to search a tree, read a log and decide if two measurements apply to the same workload. A test tag shows intent. An exit code applies to a command. The missing links are the exact example and what the runner observed for each scenario.

Ship in two slices. First ship reference lookup, including its budget and failure cases. Then ship reports and their retrieval together. Each slice has a separate acceptance run. Both work with stock OpenSpec files and the current CLI as the only entry point.

## Decisions

- D1 Keep the local graph authoritative under ADR-007 and ADR-014. Put optional links in a sidecar. Resolve them after the local walk.
- D2 Pin Git objects and line ranges under ADR-003. Let the operator supply trusted checkout locations at invocation time.
- D3 Extend the budget pass of `src/graph/bundle.ts` under ADR-010. Local block choices take precedence. Never evict one to make space.
- D4 Under ADR-004, let a test runner provide observations through one opt in file contract. Keep the Verify command as the runner.
- D5 Under ADR-003, compute each limit from explicit inputs. Store compact data for independent checks.
- D6 Extend the snapshot and group rules of ADR-015 to all report inputs and writes.
- D7 Under ADR-007, return task results with their freshness. Keep legacy text and JSON stable by default.
- D8 Under ADR-014, test both slices with an ordinary project and the upstream grammar. Keep every new file outside the spec grammar.

## Slice A. Resolve a pinned example

### Command and ownership

A maintainer chooses an example after reviewing its origin and reuse terms. This example uses a sample checkout. Substitute its full commit ID for `$REV`.

```sh
specctx reference add parser --source lib=/work/lib --rev "$REV" --file src/reader.ts --req REQ-IO-001 --symbol readChunk --lines 12:24 --usage inspect
specctx context io/1.1 --references --source lib=/work/lib --json
specctx reference show parser --source lib=/work/lib --budget 1500
```

`reference add` writes `specctx.references.json` at the project root. One UTF8 JSON object has `version: 1` and an `entries` array. Sort by ID in code point order. Each row has these fields.

| Field | Contract |
| --- | --- |
| `id`, `source` | Use `[a-z][a-z0-9_]*`. Start with a letter. At most 64 characters each. Unique ID per project. |
| `req` | A live canonical requirement ID. Many rows may cite it. |
| `rev`, `file` | Full lowercase Git commit hash of 40 or 64 hex digits. Relative POSIX path from that repository root. |
| `usage` | `inspect` by default or `reuse` with a maintainer supplied `license` string. This label records intent. It grants no rights. |
| `symbol`, `first`, `last`, `sha256` | Supply the four fields together for an excerpt. File links omit all four and print a locator only. |

For excerpt links, add computes the digest. The symbol is a literal display label of at most 128 characters. Require the label within the selected span. Select by ID even when two symbols share a label. A deliberate range handles overloads, nested declarations and languages without a parser. This first version does no name inference. Reuse `src/util/json.ts` for stable output. Reject a conflicting ID. Refresh a pin through a reviewed catalog edit. Recheck under an exclusive writer lock and rename a temporary file in the same directory. A repeat add succeeds without touching the file. Removing an entry is an ordinary reviewed catalog edit.

### Read boundary

Extend `src/cli/args.ts` to collect repeated `--source alias=/absolute/path` values only with a reference operation. Preserve scalar flag parsing elsewhere. Reject duplicate aliases, unknown fields, control characters, empty path segments, parent segments, backslashes, drive letters and absolute catalog paths. Cap the catalog at 1 MiB and 1024 entries. Reject a symlink catalog. Treat each source as a trusted local Git root supplied by the caller. Check the real root matches the requested checkout. Keep roots out of the graph, diagnostics, committed data and journal. Redact source arguments before recording commands.

Pass arguments directly to Git with literal pathspecs. Clear repository overrides as in `src/util/env.ts`. Disable replacement objects, lazy object fetching, external protocols and prompts. Require a local commit object, inspect the exact tree path via `ls-tree -z`, accept modes 100644 and 100755 only and read the blob by object ID with `cat-file`. Bound the read to 2 MiB before decoding. Reject NUL bytes and invalid UTF8. Split lines on LF. Drop a CR before LF. Ignore the final empty split after a terminating LF. Join the selected lines with LF and no extra terminator. Hash those UTF8 bytes with SHA256. Limit the selection to 200 lines and 16384 code points. Reject incomplete ranges. Label output as external data. Never execute it.

### Selection and budget

`context` and `bundle` share `--references` and `--results`. Accept task and requirement inputs only for these flags. Reject `--block` with either flag. Leave `task start` on its existing path. For a task use its directly cited requirements. For a requirement use its canonical ID. Take the union for multiple inputs. Resolve only the matching rows. Deduplicate by entry ID. Read each selected blob at most once per invocation and release it once its excerpts are built. Stop after eight distinct blobs or 8 MiB of total blob input, whichever comes first. Process in card order. Mark later bodies `read-limit` and list their IDs in `body_omitted`. Test the limit with nine files. Never scan a checkout. An ordinary command pays zero external reads and stores zero additional source bytes in the index.

Keep local choices from the existing budget pass. Before its trailer, append `result/<task>` then `ref/<id>` in lexical order within each group. Try cards first across all extras and then whole bodies in that order. Use the existing code point counter, including separators and the final LF. Count cards in `blocks` and `used`. Keep `chars`, `omitted`, `body_omitted` and `complete` under REQ-QRY-019 and REQ-QRY-026. Use `declared` provenance, `reason` equal to `reference for <req>` or `result for <task>` and the catalog or evidence path as the local source. Keep foreign file coordinates and the pin on the reference card. A locator has no expected body. Never read a blob for a card that did not fit.

An invalid catalog or unsupported argument exits 2. An unavailable checkout, missing object or digest mismatch yields a reason on the card, its ID in `body_omitted` and exit 0 for a combined lookup. Omitted cards appear only in `omitted`. Direct `reference show` returns 1 for unavailable data or insufficient budget, 2 for an unknown ID, and 0 for a complete result. It emits no partial source. This distinction lets agents recover without losing local context.

## Slice B. Record a scenario or a measurement

### Contract

Store one reviewed contract per task in `specctx.results/<change-key>/<task-number>.json`. Use canonical task IDs. A file survives archive at the same path. Absent files mean ordinary Verify for tasks with no prior contract. An example for `io/1.1` follows.

```json
{
  "version": 1,
  "task": "io/1.1",
  "inputs": ["tests/data/records.jsonl"],
  "scenarios": ["SCN-IO-001-1"],
  "metrics": [{
    "id": "parse",
    "unit": "ms",
    "workload": "records-v1",
    "profile": "arm64-release",
    "aggregate": "median",
    "minSamples": 5,
    "minOperations": 100,
    "max": 105
  }]
}
```

The runner receives `SPECCTX_RESULT_PATH`, `SPECCTX_RUN_ID` and `SPECCTX_RESULT_TASKS`. The last holds a JSON array of selected contracted task IDs in sorted order. Create a private temporary directory for each command group and supply an absent file path inside it. Generate a fresh run ID. A test adapter reads the runner's actual assertion results, writes one UTF8 JSON object by rename and propagates the test exit code. The report for that task looks like this.

```json
{
  "version": 1,
  "run": "example-run",
  "tasks": [{
    "task": "io/1.1",
    "scenarios": [{"id": "SCN-IO-001-1", "status": "pass"}],
    "metrics": [{
      "id": "parse",
      "unit": "ms",
      "workload": "records-v1",
      "profile": "arm64-release",
      "operations": 100,
      "samples": [100, 102, 105, 106, 107]
    }]
  }]
}
```

Replace `example-run` with the supplied run ID. Both arrays are required. Either may be empty. Each contract needs at least one check. Require exact sets for task, scenario and metric IDs. Match each scenario to a live requirement cited by that task at close. Reject duplicates, unknown keys and unsupported versions. Report statuses are `pass`, `fail` and `skip`. Only a passing process with all passes can succeed. A missing, stale, invalid or incomplete file fails the run. Reject manual evidence for a contracted task. Never infer success from stdout or tags.

Limit a contract and baseline to 64 KiB each. Limit one group report to 1 MiB and each sample set to 1000. Accept regular files only. Reject symlinks, paths outside the project for contract inputs and paths outside the run directory for reports. Clean the temporary directory after success, failure and timeout. Keep the current timeout and process group handling. Never persist raw stdout as part of a result. A dishonest runner can fabricate data. The result describes what the adapter reported.

### Measurement rules

Use finite nonnegative numbers and positive integer counts. `operations` is the minimum completed operations across samples. Each metric declares the exact unit, workload and execution profile. The profile identifies hardware class, OS, runtime and build mode. Require exact matches and no unit conversion. Sort a copy of the samples. Median averages the central pair for even counts. Nearest rank p95 selects index `ceil(0.95 * n) - 1` and requires at least 20 samples. Keep full precision for the verdict.

Choose exactly one rule. An absolute `max` accepts values at or below the limit. A relative rule replaces `max` with `baseline`, a project relative JSON path, and `maxRegressionPct`. The baseline stores `version: 1`, a full commit ID in `rev`, and one `metric` in report format plus `aggregate`. Check names, units, profiles, workloads, aggregation and both minimum counts. Compute the baseline with the same function. Require a positive baseline. Pass when `observed <= baselineValue * (1 + maxRegressionPct / 100)`. Reject nonfinite limits. V1 supports lower values as better. Keep approved baselines in source control. A run cannot promote its own output.

### Persistence and recovery

Extend `src/verify/run.ts` and the existing evidence reader in `src/tasks/evidence.ts`. Store an optional `results` object with version, contract hash, canonical per task report, report hash and computed metric verdicts. Hash stable JSON for normalized observations, excluding the run ID and other tasks. Keep bounded samples to recompute each verdict. Record contract, fixtures and baseline byte hashes in `files`. Include these inputs in the before and after snapshots of ADR-015. Treat changed fixtures or baselines as stale. Treat a replaced or removed contract as drift requiring an explicit reopen. A newly added contract is a stale input for a legacy command task. Include that path in selection even when the old `files` map lacks it. Report an existing manual close as drift if a contract appears. An invalid digest or inconsistent verdict is invalid evidence. Check old archive records against their recorded contract and scenario IDs. A later spec edit must not rewrite history.

`task verify` validates and reports without closing. `task done` writes on a valid pass only. `task reverify` shares a command and cwd as today and partitions one report by task. `gate --rerun` uses the same validation in its existing execution scope and writes no evidence. Ordinary check and gate only inspect records. Reuse the current failure and retry paths. Classify failures as `result-invalid`, `scenario-failed`, `metric-incomparable`, `metric-regression` or `result-conflict`. Include task, check ID and reason. Give actual, limit and unit on a regression.

Validate the whole group before the first write. Serialize competing publications for that change. Recheck prior record hashes, task file and inputs under the writer lock. Reject a conflicting snapshot. Publish with the existing atomic rename per file. Follow SCN-TASK-021-8 after an interruption. Keep published files and select only remaining stale tasks on retry. Test a mixed group with one legacy member and one contracted member. Keep failure diagnostics separate from accepted records.

`--results` inspects the requested task or directly linked active tasks of a requirement. Use the existing trust path for freshness. Show the last accepted result, its scenario IDs and each metric with workload, unit, aggregate, limit and verdict. Use `unreported` for legacy or open tasks with no report. Mark damaged data `invalid` and suppress the verdict. Show `stale` before any historical value. Never imply that a previous pass describes a failed retry.

## Acceptance and rollout

1. Create two temporary checkouts with the same commit, two overloads and one unrelated large file. Link only the second overload. At 8000 code points the small fixture must yield that one excerpt in one call, the same local blocks and zero reads of unrelated blobs. Measure default and opt in p95 over 30 alternating warm runs with the same inputs. Compare each p95 with the ADR-007 target of 200 ms. Record calls, bytes read, local block coverage, follow up reads and returned code points separately. Repeat with an exact fit and one point less.
2. Run the sample through a real test adapter. The median is 105 ms. Change one assertion, omit a scenario and raise the median in separate runs. Each run must fail for its own reason. Verify the evidence bytes on disk. Restore the fixture and retry. One `context io/1.1 --results` call must return the scenario ID, workload, 105 ms median, limit and freshness without a log read.
3. Run the same command for two tasks. Inject a stale run ID, a changed input, a concurrent writer and an interrupted publish. Errors before publication must leave accepted files intact. Interrupt between two renames and prove that the retry selects the second member alone.
4. Run both runtimes, upstream validation and parity with flags off. Compare existing JSON and text byte for byte. Document a complete example and failure recovery before release. To stop using a link, remove its row. To retire a result contract, reopen the active task and review the removal before closing again.

## Risks / Trade-offs

A pinned excerpt needs a human to refresh it. This cost buys an exact selection and keeps language tooling out of the engine. The catalog can point to untrusted text, so callers must treat examples as data. Only the operator selects accessible roots. Measurements vary across machines. An incompatible run must say why it cannot support a comparison. Keep reporting optional so a first task still works with one command.
