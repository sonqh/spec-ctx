// REQ-CHK-004 the rules of check and one fix hint per rule. The check summary prints the hint of each rule it found.

/** `hard` rules set exit 1. `advisory` rules print a warning and keep exit 0. */
export const RULES: Record<string, { level: "hard" | "advisory"; hint: string }> = {
  "missing-id": { level: "hard", hint: "Add an ID to the header. Run {run} adopt --dry-run to see the plan." },
  "scenario-id-mismatch": { level: "hard", hint: "Give the scenario the number of its requirement." },
  "bad-ref": { level: "hard", hint: "Write only IDs on the Refs line, separated by commas." },
  "task-without-req": { level: "hard", hint: "Cite a requirement in brackets on the task line, for example [REQ-ABC-001]." },
  "task-without-verify": { level: "hard", hint: "Add Verify: and a command in backticks to the task line." },
  "duplicate-id": { level: "hard", hint: "Give one of the two entries a new ID from {run} id new. For a declared kind, change the ID by hand." },
  "duplicate-task-id": { level: "hard", hint: "Give one of the two tasks a new number in the tasks file, so that each task ID is one task." },
  // REQ-CHK-024 advisory in both modes. It shows a wrong site, level, or files key.
  "kind-without-entry": { level: "advisory", hint: "No entry has this kind. Check site, level, and files of the kind in [[ids.kind]], and the [scan] globs of spec-ctx.toml." },
  "duplicate-change-key": { level: "hard", hint: "Rename one change folder, so that each key names one change." },
  "reused-id": { level: "hard", hint: "The ID is retired. Get a new ID from {run} id new." },
  // REQ-CHK-007 the hint names the string literal cause and the fix (033/D3)
  "dangling-ref": {
    level: "hard",
    hint: "No entry has this ID. Fix the ID or remove the link. A tag inside a string literal or fixture text also reads as a link. Build that text at run time, or move the file under a path in [scan] ignore.",
  },
  "unknown-task-req": { level: "hard", hint: "The task cites an ID that the index does not hold. Fix the ID on the task line." },
  "req-without-scn": { level: "hard", hint: "Add a scenario under the requirement." },
  "code-tag-no-canonical": { level: "hard", hint: "The tag names an archived requirement. Tag the current requirement." },
  "unknown-cap": { level: "hard", hint: "Add the code to caps under [ids] in spec-ctx.toml." },
  uncovered: { level: "hard", hint: "Add a test with a Covers tag for the requirement." },
  "scenario-untested": { level: "hard", hint: "Name the scenario ID in a test with a // Covers: <SCN> tag." },
  "done-without-evidence": { level: "hard", hint: "Run {run} task done. It runs the Verify command and writes the evidence." },
  // REQ-CHK-006 the hint names the why argument of task reopen (031/D8)
  "stale-evidence": { level: "advisory", hint: "Run {run} task reverify <change> after the last open task. It runs each Verify group once." },
  "evidence-invalid": { level: "hard", hint: "Run {run} task reopen <task> evidence-invalid, then {run} task done <task>." },
  "verify-drift": { level: "hard", hint: "Ask a human. Restore the old Verify, or run {run} task reopen <task> verify-drift, then {run} task done <task>." },
  "evidence-without-done": { level: "hard", hint: "Run {run} task done, or remove the evidence file." },
  // REQ-CHK-005 advisory in plain check. check --strict reports it as a hard finding (028/D5).
  "weak-verify": { level: "advisory", hint: "Name a test file or a command whose exit code proves the task." },
  // REQ-CHK-013 advisory in plain check. check --strict reports it as a hard finding (072/D3).
  "verify-misses-req": { level: "advisory", hint: "Run a test file with a Covers tag for a cited REQ, or cite the REQ that the test covers." },
  // REQ-CHK-011 the hint names the section and the place (067/D1)
  "delta-without-purpose": { level: "hard", hint: "Add a ## Purpose section with one sentence before ## ADDED Requirements in the delta. Archive copies it into the new main spec." },
  // REQ-CHK-012 the limit of strict validate after archive (069/D6)
  "spec-length": { level: "hard", hint: "Move detail from the requirement text into its scenarios. The text after the header, Refs line included, must be at most 500 characters." },
  // REQ-CHK-018 the detail names the fault. The rules follow the validate rules of OpenSpec 2.2.0 (073/D5).
  "invalid-spec": { level: "hard", hint: "Edit the file as the detail says. The rule follows the validate rules of OpenSpec 2.2.0." },
  "placeholder-purpose": { level: "advisory", hint: "Replace the placeholder under ## Purpose in the main spec with one sentence." },
  "manual-evidence": { level: "advisory", hint: "Give the task a Verify command and run {run} task done again." },
  // REQ-CHK-027 the order of the lanes (095/D2)
  "bad-after": { level: "hard", hint: "Write After: under the group heading, before the first task. Name group numbers, change/group, a change, or none, with no cycle." },
  "unseen-after": { level: "advisory", hint: "This worktree does not have that change. Run git fetch and check the key. The lane waits until the change is here." },
  // REQ-CHK-028 overlap before the build
  "lane-overlap": { level: "advisory", hint: "Add an After: line to one of the two lanes, or name the path in one lane only." },
  "shared-req": { level: "advisory", hint: "Add After: <first change> under the first group heading of the later change, and in place of each After: none." },
  // REQ-CHK-001 the hint is the block to paste. The finding line carries the ID and both titles (021/D3).
  // REQ-ADOPT-010 FROM copies the main header and TO copies the delta header, each in its own form (027/D4).
  "retitle-needs-renamed": {
    level: "hard",
    hint: "Add to the delta before the MODIFIED block. Write each ID as its header writes it, bare or in brackets:\n## RENAMED Requirements\n- FROM: `### Requirement: <ID> <old title>`\n- TO: `### Requirement: <ID> <new title>`",
  },
};

/** REQ-CLI-010 `{run}` in a hint stands for the run prefix of `[cli] run` (043/D1). */
export function hintOf(rule: string, run = "specctx"): string {
  return (RULES[rule]?.hint ?? "Read the check rules in the check spec.").replaceAll("{run}", run);
}
