// REQ-CLI-001 REQ-CLI-002 REQ-CLI-006 help text from one table of command records.
// `specctx --help` renders the three groups. `specctx <cmd> --help` renders one page.
// Every page passes `specctx lint ste --baseline 0`. Command names stay in backticks, so the lint reads them as code.
import { COMMANDS, GROUPS } from "./args.ts";

export type Group = "Read" | "Write" | "Setup";

export interface CommandHelp {
  /** The command name, one or two words. */
  name: string;
  group: Group;
  /** The arguments after the name, for the usage line and the overview. */
  args: string;
  summary: string;
  /** Command flags as [flag, text]. The global flags follow on every page. */
  flags: [string, string][];
  /** Exit codes as [code, text]. */
  exit: [string, string][];
  example: string;
  /** The overview label when it is not `<name> <args>`. */
  label?: string;
}

const OK: [string, string] = ["0", "Success."];
const USAGE: [string, string] = ["2", "A usage error."];
const INTERNAL: [string, string] = ["3", "An internal error."];
const PLAIN: [string, string][] = [OK, USAGE, INTERNAL];

const GLOBAL: [string, string][] = [
  ["--root <path>", "Use this project root."],
  ["--json", "Print one JSON document."],
  ["--help", "Show this help."],
];

const LINT_FLAGS: [string, string][] = [
  ["--baseline <n>", "Exit 0 when the hard findings are n or fewer. The default is 0."],
  ["--disable <rules>", "Ignore these rules. Separate them with commas."],
  ["--json", "Print the findings as JSON."],
  ["--selftest", "Run the built in tests of the linter."],
  ["--help", "Show this help."],
];

const LINT_EXIT: [string, string][] = [["0", "The hard findings are at the baseline or below."], ["1", "The hard findings are over the baseline."], USAGE];

export const TABLE: CommandHelp[] = [
  // Read
  { name: "status", group: "Read", args: "", summary: "Show the active changes, the current task, and the open questions.", flags: [], exit: PLAIN, example: "specctx status" },
  {
    name: "next", group: "Read", args: "", summary: "Name the next action of the loop from the files on disk. Write nothing.",
    flags: [["--change <name>", "Decide for this change. The key or the full folder name works."]],
    exit: PLAIN, example: "specctx next --json",
  },
  // REQ-LOOP-032 the lanes of the active changes (095/D6)
  {
    name: "lanes", group: "Read", args: "", summary: "Show each lane of the active changes, its state, and who holds it. Write nothing.",
    flags: [["--change <name>", "Show only this change. The key or the full folder name works."]],
    exit: PLAIN, example: "specctx lanes --json",
  },
  {
    name: "query", group: "Read", args: "[term...]", summary: "Rank the entries that contain all terms with BM25. When none do, rank the entries that contain some. With --change and no term, list every entry of that change.",
    flags: [
      ["--kind <kind>", "Show only entries of this kind. Any case works."],
      ["--change <name>", "Show only entries of this change. The key or the full folder name works."],
      ["--limit <n>", "Show n lines at most. The default is 20. Use 0 for no limit."],
      ["--all", "Show all copies of an ID."],
      ["--exact", "Keep the old rule. Match every term, score 3 for the id, 2 for the title, and 1 for the text, and never fall back to some terms."],
    ],
    exit: PLAIN, example: "specctx query lockfile --kind req",
  },
  {
    name: "context", group: "Read", args: "<task|ID|path|change>", summary: "Print what an agent needs before it edits a task, an ID, a file, or a change.",
    flags: [
      ["--budget <n>", "Keep the blocks to n characters. Each entry prints its card first. A card ends with its trust labels: the provenance and the evidence state. A card can end with | body omitted. Run bundle with its ID to get the body. A requested block always prints, also when it is longer. Then the over budget line gives the size. The truncated line names the entries that have no card. It is not in this limit. The default is 8000."],
      ["--depth <n>", "Follow links n steps. The default is 1."],
    ],
    exit: [OK, ["2", "A usage error, an unknown ID, or a bad path. It takes one input. A text of words gets a line that names the `query` command to run. Use `bundle` for several inputs or for `--block`."], INTERNAL], example: "specctx context 045/2.1",
  },
  {
    name: "related", group: "Read", args: "<ID|path|change>", summary: "Show the entries that link to an ID, a file, or a change.",
    flags: [["--depth <n>", "Follow links n steps. The default is 1."], ["--all", "Show all copies of an ID."]],
    exit: [OK, ["2", "A usage error, an unknown ID, or a path that is not a file in the repository."], INTERNAL], example: "specctx related src/graph/bundle.ts",
  },
  {
    name: "impact", group: "Read", args: "<path>", summary: "Print the requirements a file touches, the tasks that cite them, and the commands that check them.",
    flags: [
      ["--archived", "List the archived tasks. The default counts them."],
      ["--all", "Show every command of the plan. The default shows 10."],
    ],
    exit: [OK, ["2", "A usage error, or a path that is not a file in the repository. It takes one file."], INTERNAL], example: "specctx impact src/graph/bundle.ts",
  },
  {
    name: "bundle", group: "Read", args: "<ID|path|change...>", summary: "Print the spec text for the IDs, files, or changes and their links.",
    flags: [
      ["--budget <n>", "Keep the blocks to n characters. Each entry prints its card first. A card ends with its trust labels: the provenance and the evidence state. A card can end with | body omitted. Run bundle with its ID to get the body. A requested block always prints, also when it is longer. Then the over budget line gives the size. The truncated line names the entries that have no card. It is not in this limit. The default is 8000."],
      ["--depth <n>", "Follow links n steps. The default is 1."],
      ["--all", "Show all copies of an ID."],
      ["--block", "Print only the requirement block, as it sits in the spec file. Each ID must be a requirement."],
    ],
    exit: [OK, ["2", "A usage error, an unknown ID, a bad path, or an ID that is not a requirement."], INTERNAL], example: "specctx bundle REQ-IDX-001 --budget 3000",
  },
  {
    name: "check", group: "Read", args: "", summary: "Find ID and link errors.",
    flags: [["--strict", "Also find gaps in tests and evidence, and faults in spec files."]],
    exit: [["0", "No finding."], ["1", "One finding or more."], USAGE, INTERNAL], example: "specctx check --strict",
  },
  {
    // REQ-CLI-011 REQ-DIST-022 the summary names the rule that the lint step skips (069/D7)
    name: "gate", group: "Read", args: "",
    summary: "Run `check`, the baseline against the merge base of [gate] base, the markdown linters, the spec rules of OpenSpec 2.2.0, and the length check. The lint step skips the rule `synonym-rotation` of `lint ste`. With [gate] openspec set, it also runs that command on the specs and names each difference. Stop at the first failure.",
    flags: [
      ["--strict", "Run `check` and the spec rules in strict mode."],
      ["--markdown <globs>", "Lint these markdown globs instead of [gate] markdown. Separate them with spaces."],
      ["--rerun", "Run only the rerun step. Run the command of each task that the range closed. Compare its exit code with the evidence."],
      ["--base <ref>", "With --rerun, take the merge base with this ref. The default is [gate] base."],
    ],
    exit: [["0", "Every step passed."], ["1", "A step failed."], USAGE, INTERNAL], example: "specctx gate --strict",
  },
  {
    name: "task next", group: "Read", args: "", summary: "Show the next open task.",
    flags: [["--change <name>", "Look only in this change. The key or the full folder name works."]],
    exit: [["0", "An open task."], ["1", "No open task."], USAGE, INTERNAL], example: "specctx task next --change 008",
  },
  {
    name: "task verify", group: "Read", args: "<task>", summary: "Run the `Verify:` command of a task. Write nothing.",
    flags: [], exit: [["0", "The command passed."], ["1", "The command failed."], USAGE, INTERNAL], example: "specctx task verify 008/1.1",
  },
  {
    name: "stats", group: "Read", args: "", summary: "Show five metrics for each change and the gate runs.",
    flags: [["--change <name>", "Show only this change."], ["--write", "Also write docs/metrics/<date>.md."]],
    exit: PLAIN, example: "specctx stats --write",
  },
  // REQ-LEARN-005 the learn step (ADR-017)
  {
    name: "learn", group: "Read", args: "", summary: "Print what went wrong in the change and before, and the three answers that close the learn step. Write nothing.",
    flags: [["--change <name>", "Read this change. The key or the full folder name works."]],
    exit: PLAIN, example: "specctx learn --change 008",
  },
  {
    name: "report", group: "Read", args: "", summary: "Print a bug report from the run journal in .ctx/local. Review it, then file it with `gh issue create`. Write nothing.",
    flags: [],
    exit: [OK, ["2", "A usage error. The command has no JSON output."], INTERNAL], example: "specctx report > report.md",
  },
  {
    name: "lint tells", group: "Read", args: "<file...>", summary: "Find the AI writing tells in markdown files. Read stdin when no file is given.",
    flags: LINT_FLAGS, exit: LINT_EXIT, example: "specctx lint tells --baseline 0 README.md",
  },
  {
    name: "lint ste", group: "Read", args: "<file...>", summary: "Find the breaks of the structural STE rules in markdown files. Read stdin when no file is given.",
    flags: LINT_FLAGS, exit: LINT_EXIT, example: "specctx lint ste --baseline 0 README.md",
  },
  // Write
  { name: "build", group: "Write", args: "", summary: "Write the index to .ctx/index.json.", flags: [], exit: PLAIN, example: "specctx build" },
  {
    name: "id new", group: "Write", args: "<kind> <code>", summary: "Print the next free ID. The kind is REQ, SCN, ADR, or DEC. A second call before `build` prints the same ID.",
    flags: [["--for <REQ-ID>", "Give the requirement of a new scenario."], ["--count <n>", "Print n IDs in sequence. Use it to get several IDs before `build`."]],
    exit: [OK, ["2", "A usage error or an unknown code."], INTERNAL], example: "specctx id new REQ IDX",
  },
  {
    name: "id retire", group: "Write", args: "<ID> <reason>", summary: "Add an ID to decisions/retired-ids.md.",
    flags: [], exit: [OK, ["2", "A usage error, or the ID is still in use."], INTERNAL], example: "specctx id retire REQ-IDX-009 merged into REQ-IDX-001",
  },
  {
    name: "task start", group: "Write", args: "<task>", summary: "Print the bundle of a task and set it as the current task.",
    flags: [["--here", "Start the task although another place holds its lane. Use it to take over a lane."]],
    exit: [OK, ["1", "Another place holds the lane, or a running lane shares a file with it."], ["2", "A usage error, or the task is done or unknown."], INTERNAL], example: "specctx task start 008/1.1",
  },
  {
    name: "task done", group: "Write", args: "<task>", summary: "Run the `Verify:` command. On success, write the evidence and set the checkbox.",
    flags: [["--manual <note>", "Record a manual note. A task with no `Verify:` command needs this flag."]],
    exit: [OK, ["1", "The `Verify:` command failed, or its test files cover no cited requirement, or another place has the task. The task stays open."], USAGE, INTERNAL], example: "specctx task done 008/1.1",
  },
  {
    name: "task reopen", group: "Write", args: "<task> <why>", summary: "Clear the checkbox and keep the reason. Git history keeps the old evidence.",
    flags: [], exit: PLAIN, example: "specctx task reopen 008/1.1 the spec changed",
  },
  // REQ-TASK-020 one run per Verify group for the done tasks whose files changed (089/D5)
  {
    name: "task reverify", group: "Write", args: "<change>", summary: "Run the `Verify:` command of each done task whose files changed. Run each command once. Write the evidence only when all runs pass.",
    flags: [], exit: [OK, ["1", "A run failed, a Verify changed a recorded file, or the evidence of a task is not valid. No evidence changes."], USAGE, INTERNAL], example: "specctx task reverify 008",
  },
  // REQ-LOOP-020 the three commit forms. With [loop] commit = "off" each prints `commit: off` (070/D7).
  {
    name: "commit task", group: "Write", args: "<task>", summary: "Commit the files of a done task again from its evidence. Use it after a failed commit. It does nothing when [loop] commit is \"off\".",
    flags: [], exit: [OK, ["1", "Git did not write the commit."], USAGE, INTERNAL], example: "specctx commit task 008/1.1",
  },
  {
    name: "commit plan", group: "Write", args: "<change>", summary: "Commit the change folder, the new or changed files under decisions/, and the session files. Run it after the human approves the plan.",
    flags: [], exit: [OK, ["1", "Git did not write the commit."], USAGE, INTERNAL], example: "specctx commit plan 008",
  },
  {
    name: "commit archive", group: "Write", args: "<change>", summary: "Commit the files that the archive steps write under openspec/, decisions/, docs/, and .ctx/, CHANGELOG.md, README.md, and the test of each lesson. Print each other changed path as `left out:`.",
    flags: [], exit: [OK, ["1", "Git did not write the commit."], USAGE, INTERNAL], example: "specctx commit archive 008",
  },
  {
    name: "new change", group: "Write", args: "<name>",
    summary: "Create openspec/changes/<name>/ with .openspec.yaml. Add openspec/specs/, openspec/changes/archive/, and a config when none exists. It has no --json. Write nothing when a check fails.",
    flags: [],
    exit: [OK, ["1", "The name is bad, the change exists, the number is taken, or the schema is not spec-driven. No file changed."], USAGE, INTERNAL], example: "specctx new change 009-add-login",
  },
  {
    name: "archive", group: "Write", args: "<change>",
    summary: "Merge the delta specs of a change into openspec/specs/, then move the change to openspec/changes/archive/ with the date. Write nothing when a check fails.",
    flags: [["-y, --yes", "Archive although a task is open. Without it an open task stops the archive."]],
    exit: [OK, ["1", "A check refused the archive. No file changed."], USAGE, INTERNAL], example: "specctx archive 008-first-run-ux -y",
  },
  { name: "handoff write", group: "Write", args: "", summary: "Write .ctx/handoff.md from the index and the evidence.", flags: [], exit: PLAIN, example: "specctx handoff write" },
  {
    name: "handoff ask", group: "Write", args: "<question>", summary: "Add an open question to the handoff.",
    flags: [
      ["--change <name>", "Give the question to this change, not to the current task. The key or the full folder name works."],
      ["--plan", "Mark the question as the plan approval. Only this mark ends the plan stop. It needs --change."],
    ],
    exit: PLAIN, example: "specctx handoff ask --change 008 --plan \"plan ready for 008-tasks. Approve to start the tasks?\"",
  },
  {
    name: "handoff resolve", group: "Write", args: "<n> <answer>", summary: "Move open question n to the resolved list. When two open questions have one n, give n and the key, as in 7-1a2b3c.",
    flags: [
      ["--approve", "Approve a plan, archive, or drift question. These questions need this or --reject."],
      ["--reject", "Reject a plan, archive, or drift question. The stop stays."],
    ],
    exit: PLAIN, example: "specctx handoff resolve 1 --approve \"yes, for one release\"",
  },
  // REQ-LEARN-003 the record of a skill of [skills] (ADR-017)
  {
    name: "ran", group: "Write", args: "<name> <result>", summary: "Record that a skill of [skills] ran. `next` must ask for this skill.",
    flags: [["--change <name>", "Record it for this change. The key or the full folder name works."]],
    exit: [OK, ["1", "`next` does not ask for this skill. No file changed."], USAGE, INTERNAL], example: "specctx ran architect \"2 faults, both fixed\" --change 008",
  },
  // REQ-LEARN-007 the answers of the learn step
  {
    name: "learn none", group: "Write", args: "<why>", summary: "Close the learn step with no lesson. `next` must ask for the learn step.",
    flags: [["--change <name>", "Answer for this change. The key or the full folder name works."]],
    exit: [OK, ["1", "`next` does not ask for the learn step. No file changed."], USAGE, INTERNAL], example: "specctx learn none \"one time slip\" --change 008",
  },
  {
    name: "learn test", group: "Write", args: "<file> <fault>", summary: "Close the learn step with one new test file. Run the command of --run once, and write the lesson only when it passes. See the test fail on the fault first.",
    flags: [
      ["--change <name>", "Answer for this change. The key or the full folder name works."],
      ["--run <command>", "The command that runs the new file. It must name the file."],
    ],
    exit: [OK, ["1", "The command failed, or the file or the command is not allowed. No lesson is written."], USAGE, INTERNAL], example: "specctx learn test tests/slip.test.ts \"wrong path\" --run \"bun test tests/slip.test.ts\" --change 008",
  },
  {
    name: "learn propose", group: "Write", args: "<fix>", summary: "Close the learn step with a proposal for a later change. Print the key of the proposal. The archive question names it.",
    flags: [["--change <name>", "Answer for this change. The key or the full folder name works."]],
    exit: [OK, ["1", "`next` does not ask for the learn step. No file changed."], USAGE, INTERNAL], example: "specctx learn propose \"check the path before the write\" --change 008",
  },
  // REQ-LEARN-004 a correction of the user, at any step
  {
    name: "learn note", group: "Write", args: "<text>", summary: "Write what the user corrected to a file in .ctx/lessons/. It works at each step. The next learn step shows it.",
    flags: [], exit: PLAIN, example: "specctx learn note \"the owner wants short lines\"",
  },
  // REQ-LEARN-010 the end of a proposal that the owner does not want
  {
    name: "learn drop", group: "Write", args: "<key> <why>", summary: "Drop a proposal that the owner does not want. The file of the proposal stays.",
    flags: [], exit: [OK, ["2", "A usage error, or no proposal has the key."], INTERNAL], example: "specctx learn drop a1b2c3 \"not worth it\"",
  },
  // Setup
  {
    name: "init", group: "Setup", args: "", summary: "Write a default spec-ctx.toml file.",
    flags: [
      ["--schema", "Also install the ID templates and add the spec-ctx rules to openspec/config.yaml."],
      ["--skills", "Also install the specctx-run skill and its aliases in .claude/skills and .agents/skills."],
      ["--all", "Do all three."],
      ["--force", "Replace the files that have other content. spec-ctx.toml stays."],
    ],
    exit: PLAIN, example: "specctx init --all",
  },
  {
    name: "adopt", group: "Setup", args: "", summary: "Write IDs into the headers of the main specs and the active deltas. Undo on a new finding.",
    flags: [["--dry-run", "Show the ID that each header without an ID gets. Write nothing."]],
    exit: [["0", "The IDs are written, or nothing is left to adopt."], ["1", "The dry run found headers to adopt, or a new finding undid the write."], USAGE, INTERNAL],
    example: "specctx adopt --dry-run",
  },
  {
    name: "baseline write", group: "Setup", args: "", summary: "Record the current debt in .ctx/baseline.json. `check` then hides it.",
    flags: [], exit: PLAIN, example: "specctx baseline write",
  },
  { name: "baseline prune", group: "Setup", args: "", summary: "Remove the entries that no longer apply.", flags: [], exit: PLAIN, example: "specctx baseline prune" },
  {
    name: "help", group: "Setup", args: "<command>", summary: "Show the help page of one command.",
    flags: [], exit: [OK, ["2", "An unknown command."]], example: "specctx help task start",
  },
];

const WIDTH = 29;

/** One label line: two spaces, the label in backticks, padded. A long label puts the text on the next line. */
function row(label: string, text: string): string {
  const cell = `\`${label}\``;
  if (cell.length < WIDTH) return `  ${cell.padEnd(WIDTH)}${text}`;
  return `  ${cell}\n  ${" ".repeat(WIDTH)}${text}`;
}

const usageOf = (c: CommandHelp): string => `${c.name}${c.args ? " " + c.args : ""}`;

function overview(): string {
  const out = ["specctx: a context engine and task workflow for OpenSpec projects.", "", "Usage: specctx <command> [flags]", ""];
  for (const g of ["Read", "Write", "Setup"] as Group[]) {
    out.push(`${g}:`);
    for (const c of TABLE.filter((x) => x.group === g)) out.push(row(c.label ?? usageOf(c), c.summary));
    out.push("");
  }
  out.push("Command flags:");
  for (const c of TABLE) {
    if (c.name.startsWith("lint ")) continue;
    for (const [flag, text] of c.flags) out.push(row(`${c.name} ${flag}`, text));
  }
  for (const [flag, text] of LINT_FLAGS.filter(([f]) => f !== "--help")) out.push(row(`lint ${flag}`, text));
  out.push("");
  out.push("Global flags:");
  for (const [flag, text] of GLOBAL) out.push(row(flag, text));
  out.push(row("--version", "Show the version."));
  out.push("");
  out.push("Exit codes: 0 for success, 1 for findings or a failed `Verify:` command, 2 for a usage error, 3 for an internal error.");
  out.push("Run `specctx help <command>` or `specctx <command> --help` for the page of one command.");
  return out.join("\n") + "\n";
}

export const HELP = overview();

/** REQ-CLI-006 the page of one command: Usage, Flags, Exit codes, Example. */
export function commandPage(c: CommandHelp): string {
  const lint = c.name.startsWith("lint ");
  // REQ-JRN-008 the report page lists no --json, because report has no JSON output
  const global = c.name === "report" ? GLOBAL.filter(([f]) => f !== "--json") : GLOBAL;
  const flags = lint ? c.flags : [...c.flags, ...global];
  const out = [
    `specctx ${c.name}: ${c.summary}`,
    "",
    "Usage:",
    `  \`specctx ${usageOf(c)}${flags.length ? " [flags]" : ""}\``,
    "",
    "Flags:",
    ...flags.map(([f, t]) => row(f, t)),
    "",
    "Exit codes:",
    ...c.exit.map(([code, t]) => `  \`${code}\` ${t}`),
    "",
    "Example:",
    `  \`${c.example}\``,
  ];
  return out.join("\n") + "\n";
}

export function findHelp(name: string): CommandHelp | undefined {
  return TABLE.find((c) => c.name === name);
}

/**
 * The help for `specctx help <words>` or `specctx <words> --help`. A group name such as `task`
 * prints the pages of its subcommands. Unknown words return null.
 */
export function helpFor(name: string): string | null {
  const one = findHelp(name);
  if (one) return commandPage(one);
  if (GROUPS.includes(name) || name === "lint") {
    const subs = TABLE.filter((c) => c.name.startsWith(name + " "));
    if (subs.length) return subs.map(commandPage).join("\n");
  }
  return null;
}

/** REQ-CLI-002 REQ-CLI-006 the command list of the unknown command error. `help` and `lint` are in it. */
export function commandList(): string {
  const names = [...COMMANDS, "lint", "help"];
  return `commands: ${names.join(", ")}\n`;
}
