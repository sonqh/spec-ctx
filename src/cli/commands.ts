// REQ-CLI-001 REQ-CLI-002 REQ-QRY-034 REQ-QRY-035 command actions.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Io } from "../main.ts";
import type { Parsed } from "./args.ts";
import { UsageExit } from "./errors.ts";
import { findRoot, requireProject } from "./root.ts";
import { defaults } from "../config.ts";
import { hintOf } from "../check/hints.ts";
import { paint } from "./color.ts";
import { runCommand } from "../runcmd.ts";
import { laneSignal, note } from "../journal/note.ts";

/** check with warnings and the baseline filter. Strict mode adds the strict rules and the warnings. */
async function runCheck(root: string, cfg: import("../config.ts").Config, data: import("../index/types.ts").Index, strict: boolean) {
  const { check } = await import("../check/check.ts");
  const { applyBaseline } = await import("../baseline/baseline.ts");
  const findings = check(root, cfg, data, strict);
  let warnings: string[] = [];
  if (!strict) {
    // REQ-CHK-005 plain check prints weak-verify as an advisory warning (028/D3)
    const { weakVerifyWarnings } = await import("../check/check.ts");
    // REQ-CHK-013 and verify-misses-req, its plain form (072/D3)
    const { oracleWarnings } = await import("../check/oracle.ts");
    warnings = [...weakVerifyWarnings(data.entries), ...oracleWarnings(data.entries)];
  } else {
    const { manualWarnings, staleWarnings } = await import("../check/evidence.ts");
    const { listEvidence } = await import("../tasks/evidence.ts");
    const evidence = listEvidence(root);
    // REQ-CHK-003 stale-evidence is a warning, so it never sets the exit code (089/D1)
    warnings = [...manualWarnings(root, data.entries, evidence), ...staleWarnings(root, data.entries, evidence)];
  }
  // REQ-CHK-011 a placeholder Purpose is a warning in both modes
  const { placeholderPurposeWarnings } = await import("../check/purpose.ts");
  // REQ-CHK-011 strict mode reports it as a hard finding from check(), so the warning stays in plain mode only
  if (!strict) warnings = [...warnings, ...placeholderPurposeWarnings(root)];
  // REQ-CHK-027 REQ-CHK-028 the advisory lines of the lanes
  const { laneWarnings } = await import("../check/lanes.ts");
  warnings = [...warnings, ...laneWarnings(root, cfg, data.entries, strict)];
  // REQ-CHK-024 a declared kind with no entry is an advisory line in both modes
  const { kindWarnings } = await import("../check/sites.ts");
  warnings = [...warnings, ...kindWarnings(cfg, data.entries)];
  return applyBaseline(root, findings, warnings);
}

/**
 * REQ-CHK-004 the findings, then a blank line, the summary line, and one line per rule with its hint.
 * A warning counts as advisory. The `baselined` line stays last (REQ-CHK-002).
 */
export function checkText(r: { findings: { file: string; line: number; rule: string; id: string; detail?: string; hint?: string }[]; warnings: string[]; baselined: number }, tty?: boolean, run = "specctx", deferred: { change: string; untested: number; open: number }[] = []): string {
  // REQ-CLI-008 every finding of check is hard, so every finding line is red. stale-evidence is one of them.
  // REQ-CHK-001 a finding with a detail, such as a retitle, carries it after the ID (021/D2)
  const body = r.findings.map((x) => paint("fail", `${x.file}:${x.line}  ${x.rule}  ${x.id}${x.detail ? `  ${x.detail}` : ""}\n`, tty)).join("")
    + r.warnings.map((w) => `warning: ${w}\n`).join("");
  // REQ-CHK-010 a deferred line is not a finding. It comes before the baselined line, which stays last (052/D3).
  const base = deferred.map((d) => `deferred: ${d.change}  ${d.untested} untested delta item${d.untested === 1 ? "" : "s"}, ${d.open} open task${d.open === 1 ? "" : "s"}\n`).join("") + (r.baselined ? `baselined: ${r.baselined}\n` : "");
  const n = r.findings.length + r.warnings.length;
  if (!n) return paint("dim", "0 findings\n", tty) + base;
  const files = new Set(r.findings.map((x) => x.file));
  const count = new Map<string, number>();
  for (const x of r.findings) count.set(x.rule, (count.get(x.rule) ?? 0) + 1);
  for (const w of r.warnings) {
    const [rule, task, at] = w.split(" ");
    count.set(rule!, (count.get(rule!) ?? 0) + 1);
    // REQ-CHK-005 a weak-verify warning ends with <file>:<line> of the task line (028/D4)
    // REQ-CHK-013 a verify-misses-req warning has the same shape (072/D3)
    // REQ-CHK-027 REQ-CHK-028 the warnings of the lanes have the same shape
    if (["weak-verify", "verify-misses-req", "unseen-after", "lane-overlap", "shared-req"].includes(rule!) && at) files.add(at.replace(/:\d+$/, ""));
    // a manual-evidence warning names a task. Its file is the evidence file of the task.
    else if (task?.includes("/")) files.add(`.ctx/evidence/${task}.json`);
  }
  // REQ-CHK-006 the distinct hints that findings carry, in finding order. A rule with none prints the table hint (031/D6).
  const own = new Map<string, string[]>();
  for (const x of r.findings) {
    if (x.hint === undefined) continue;
    const l = own.get(x.rule) ?? [];
    if (!l.includes(x.hint)) l.push(x.hint);
    own.set(x.rule, l);
  }
  const rules = [...count.keys()].sort();
  return body
    + "\n" + paint("dim", `${n} finding${n === 1 ? "" : "s"} in ${files.size} file${files.size === 1 ? "" : "s"} (${r.findings.length} hard, ${r.warnings.length} advisory)\n`, tty)
    + rules.map((rule) => `${rule}  ${count.get(rule)}  ${own.get(rule)?.join("\n") ?? hintOf(rule, run)}\n`).join("")
    + base;
}

/** REQ-QRY-042 the commands that read the names of requirements with no ID */
const LOOKUPS = new Set(["query", "related", "bundle", "context"]);

export async function run(p: Parsed, io: Io): Promise<number> {
  const f = p.flags;
  const json = !!f.json;
  const cmd = p.command!;
  if (cmd === "init") return init(p, io);
  const root = findRoot(io.cwd, f.root as string | undefined);
  requireProject(root);
  // REQ-JRN-001 the root is known now, so the bin entry may write the journal
  note(io, { root });
  // REQ-JRN-004 report runs before the config load, so a broken config still reports
  if (cmd === "report") {
    if (p.positional.length) throw new UsageExit("report takes no arguments");
    // REQ-JRN-008 report prints Markdown only
    if (json) throw new UsageExit("report takes no --json flag");
    const { buildReport } = await import("../journal/report.ts");
    const { VERSION } = await import("../version.ts");
    io.out(buildReport(root, new Date(), { version: VERSION, node: process.version, platform: process.platform, arch: process.arch }).text);
    return 0;
  }
  const { loadConfigOrExit } = await import("./config.ts");
  const cfg = loadConfigOrExit(root);
  // REQ-JRN-006 the exit 3 line names the report command with this prefix
  note(io, { run: cfg.cli.run });
  const { dumps } = await import("../util/json.ts");
  const print = (v: unknown): void => io.out(dumps(v) + "\n");
  if (cmd === "build") {
    if (p.positional.length) throw new UsageExit("build takes no arguments");
    const { buildIndex } = await import("../index/build.ts");
    const { INDEX_PATH } = await import("../index/place.ts");
    const data = buildIndex(root, cfg, { path: INDEX_PATH });
    if (json) print({ entries: data.entries.length, index: INDEX_PATH, problems: data.problems.length });
    else io.out(`indexed ${data.entries.length} entries, ${data.problems.length} problem(s) -> ${INDEX_PATH}\n`);
    return 0;
  }
  if (cmd === "adopt") {
    if (p.positional.length) throw new UsageExit("adopt takes no arguments");
    const { planAdopt, planLines } = await import("../adopt/plan.ts");
    const plan = planAdopt(root, cfg);
    if (!f["dry-run"]) {
      const { applyAdopt } = await import("../adopt/write.ts");
      return applyAdopt(root, cfg, plan, io, json);
    }
    if (json) print(plan);
    else if (!plan.edits.length) io.out(plan.unmatched.length ? planLines(plan).join("\n") + "\nnothing to adopt\n" : "nothing to adopt\n");
    // REQ-CLI-007 the dry run ends with the next step. REQ-ADOPT-001 the exit code stays 1 and the last line says why (017/D5).
    else io.out(planLines(plan).join("\n") + `\nexit 1: ${plan.edits.length} headers need an ID. Next: ${runCommand(cfg.cli.run, "adopt")}\n`);
    return plan.edits.length ? 1 : 0;
  }
  if (cmd === "new change") {
    // REQ-CLI-017 the native new change. It writes the folder and .openspec.yaml of OpenSpec 2.2.0 and refuses --json (075/D7).
    if (json) throw new UsageExit("new change has no --json");
    if (p.positional.length !== 1) throw new UsageExit("new change needs one name");
    const { newChange, NewChangeError } = await import("../planning/newchange.ts");
    try {
      const r = newChange(root, p.positional[0]!, undefined, undefined, (line) => io.err(line + "\n"));
      io.out(`Created change '${p.positional[0]}' at ${r.path}/\nnext: ${runCommand(cfg.cli.run, "next")}\n`);
      return 0;
    } catch (e) {
      if (!(e instanceof NewChangeError)) throw e;
      io.err(`new change: ${e.message}\nNo files were changed.\n`);
      return 1;
    }
  }
  if (cmd === "archive") {
    // REQ-CLI-013 the native archive. The plan reads and checks, and the apply step writes or restores (074/D8).
    if (p.positional.length !== 1) throw new UsageExit("archive needs one change");
    const { planArchive, ArchiveRefusal } = await import("../archive/plan.ts");
    const { applyArchive } = await import("../archive/apply.ts");
    try {
      const plan = planArchive(root, p.positional[0]!, { yes: !!f.yes });
      for (const w of plan.warnings) io.err(`warning: ${w}\n`);
      const lines = applyArchive(plan);
      if (json) print({ change: plan.change, archived: plan.archiveName, specs: plan.specs.filter((s) => s.write).map((s) => ({ capability: s.cap, ...s.counts })), warnings: plan.warnings });
      else io.out(lines.map((l) => l + "\n").join(""));
      return 0;
    } catch (e) {
      if (!(e instanceof ArchiveRefusal)) throw e;
      io.err(`archive: ${e.message}\nNo files were changed.\n`);
      return 1;
    }
  }
  if (cmd === "baseline write" || cmd === "baseline prune") {
    if (p.positional.length) throw new UsageExit(`${cmd} takes no arguments`);
    const { buildIndex } = await import("../index/build.ts");
    const { check } = await import("../check/check.ts");
    const { manualWarnings } = await import("../check/evidence.ts");
    const { listEvidence } = await import("../tasks/evidence.ts");
    const { writeBaseline, pruneBaseline, BASELINE_PATH } = await import("../baseline/baseline.ts");
    const data = buildIndex(root, cfg);
    const findings = check(root, cfg, data, true);
    const warnings = manualWarnings(root, data.entries, listEvidence(root));
    // REQ-ADOPT-007 the lint debt of the gate globs joins the baseline
    const { lintCounts } = await import("../lint/counts.ts");
    const lint = lintCounts(root, cfg.gate.markdown.join(" ")).counts;
    if (cmd === "baseline write") {
      const list = writeBaseline(root, findings, warnings, lint);
      if (json) print({ baseline: BASELINE_PATH, entries: list.length });
      else io.out(`wrote ${BASELINE_PATH} with ${list.length} entr${list.length === 1 ? "y" : "ies"}\n`);
    } else {
      const n = pruneBaseline(root, findings, warnings, lint);
      if (json) print({ pruned: n });
      else io.out(`pruned ${n}\n`);
    }
    return 0;
  }
  if (cmd === "gate") {
    if (p.positional.length) throw new UsageExit("gate takes no arguments");
    // REQ-CLI-009 the rerun mode runs only the rerun step
    if (f.base !== undefined && !f.rerun) throw new UsageExit("--base needs --rerun");
    if (f.rerun) {
      const { runRerun } = await import("./gate.ts");
      return runRerun(root, cfg, { strict: !!f.strict, base: (f.base as string | undefined) || cfg.gate.base, json }, io);
    }
    const { runGate } = await import("./gate.ts");
    // REQ-DIST-022 the opt in upstream validate. The variable wins over the key, and an empty value is off (082/D8).
    const { resolveUpstream } = await import("./upstream.ts");
    const strict = !!f.strict;
    return runGate(root, {
      strict,
      markdown: (f.markdown as string | undefined) ?? cfg.gate.markdown.join(" "),
      // REQ-ADOPT-008 the ref for the merge base, and the subject override for tests (020/D4)
      base: cfg.gate.base,
      baselineSubject: process.env.SPECCTX_BASELINE_SUBJECT,
      json,
      upstream: resolveUpstream(cfg.gate.openspec),
      check: async () => {
        const { buildIndex } = await import("../index/build.ts");
        const { check } = await import("../check/check.ts");
        void check;
        const data = buildIndex(root, cfg);
        const r = await runCheck(root, cfg, data, strict);
        return { code: r.findings.length ? 1 : 0, out: checkText(r, io.tty, cfg.cli.run) };
      },
    }, io);
  }
  if (cmd === "ran") {
    // REQ-LEARN-003 the command loads the index itself, for the decision of `next`.
    const { runRan } = await import("./ran.ts");
    return runRan({ root, cfg, p, io, json });
  }
  const { loadIndex } = await import("../index/build.ts");
  const need = (n: number, what: string): void => {
    if (p.positional.length < n) throw new UsageExit(`${cmd} needs ${what}`);
  };
  // REQ-QRY-001 no term lists a whole change. Without --change a term is required (017/D6).
  if (cmd === "query" && !f.change) need(1, "at least one term");
  if (cmd === "related") {
    need(1, "one ID, path, or change");
    if (p.positional.length > 1) throw new UsageExit("related takes one ID, path, or change");
  }
  if (cmd === "impact") {
    need(1, "one file");
    if (p.positional.length > 1) throw new UsageExit("impact takes one file");
  }
  if (cmd === "results") {
    // REQ-VER-020 with no key the table would show an empty state that says nothing about the tests
    if (p.positional.length > 1) throw new UsageExit("results takes one change or ID");
    if (!cfg.verify.junit.length) throw new UsageExit('results needs [verify] junit in spec-ctx.toml, such as junit = ["reports/**/*.xml"]');
  }
  if (cmd === "bundle") need(1, "at least one ID, path, or change");
  if (cmd === "context") {
    need(1, "one task, ID, path, or change");
    if (p.positional.length > 1) {
      // REQ-QRY-035 several inputs and none ID-shaped are words, so the usage error carries the pointer
      const { idShaped, declaredShapes } = await import("../graph/path.ts");
      const { queryPointer } = await import("../graph/input.ts");
      const shapes = declaredShapes(cfg.ids.kinds);
      const line = p.positional.some((i) => idShaped(i, shapes)) ? null : queryPointer(cfg.cli.run, p.positional);
      throw new UsageExit("context takes one task, ID, path, or change" + (line ? `\n${line}` : ""));
    }
  }
  if ((cmd === "status" || cmd === "check" || cmd === "next") && p.positional.length) throw new UsageExit(`${cmd} takes no arguments`);
  if (cmd === "lanes") {
    // REQ-LOOP-032 it reads the files and git, and no index. It writes nothing (095/D6).
    if (p.positional.length) throw new UsageExit("lanes takes no arguments");
    const { matchesChange } = await import("../index/scan.ts");
    const { readLanes, startable, stateOf } = await import("../lanes/state.ts");
    const facts = readLanes(root, cfg, (line) => io.err(line + "\n"));
    const want = f.change as string | undefined;
    const lanes = facts.lanes.filter((l) => want === undefined || matchesChange(l.change, want));
    const { activeFolders } = await import("../loop/next.ts");
    // a change with no task yet has no lane, and it is still a change
    const active = activeFolders(root).filter((c) => want === undefined || matchesChange(c, want));
    if (want !== undefined && !lanes.length && !active.length) throw new UsageExit(`no change ${want}`);
    const rows = lanes.map((l) => ({ lane: l, ...stateOf(facts, l), closed: l.here ? l.tasks.length - l.open.length : 0 }));
    if (json) {
      print(rows.map(({ lane: l, state, where, why, closed }) => ({ after: l.after, change: l.change, closed, files: l.files, id: l.id, state, title: l.title, total: l.tasks.length, where, why })));
      return 0;
    }
    if (!rows.length && !active.length) {
      io.out("no active change\n");
      return 0;
    }
    const free = startable(facts, lanes);
    // a change that only other places have gets one line, so old branches do not fill the list
    const here = rows.filter((r) => r.lane.only === null);
    const width = Math.max(...here.map((r) => r.lane.id.length));
    io.out(`${free.length} lane${free.length === 1 ? "" : "s"} can start now.\n`);
    // REQ-LOOP-032 the score of a plan here with no closed task, here or in another place. After the start, the states say more (098/D6).
    const { linkText, scorePlan, scoreText } = await import("../lanes/score.ts");
    const { parsePlan } = await import("../lanes/plan.ts");
    const scoreLines = (change: string): string[] => {
      const own = here.filter((r) => r.lane.change === change);
      if (own.length < 2 || own.some((r) => r.closed > 0 || r.lane.holders.some((h) => h.closed.length > 0))) return [];
      const text = readFileSync(join(root, "openspec/changes", change, "tasks.md"), "utf8");
      const score = scorePlan(parsePlan(text, cfg.ids.task_pattern), change);
      if (!score) return [];
      return [`Plan ${change}. ${scoreText(score)}`, ...score.chain.map((c) => `  lane ${c.group}  ${linkText(c) ?? "starts the longest chain"}`)];
    };
    for (const [i, { lane: l, state, where, why, closed }] of here.entries()) {
      const what = state === "ready" ? runCommand(cfg.cli.run, `task start ${l.id.slice(0, l.id.lastIndexOf("/"))}/${l.open[0]!.num}`)
        : where.length ? where.join(", ") + (why ? ` (${why})` : "") : (why ?? "");
      io.out([l.id.padEnd(width), state.padEnd(7), `${closed}/${l.tasks.length}`, l.title, what].filter(Boolean).join("  ") + "\n");
      if (here[i + 1]?.lane.change !== l.change) for (const line of scoreLines(l.change)) io.out(line + "\n");
    }
    const elsewhere = new Map<string, { from: string; lanes: number }>();
    for (const { lane: l } of rows) {
      if (l.only === null) continue;
      const c = elsewhere.get(l.change) ?? { from: l.only, lanes: 0 };
      elsewhere.set(l.change, c);
      c.lanes++;
    }
    for (const [change, c] of elsewhere) io.out(`${change}  only in ${c.from}  ${c.lanes} lane${c.lanes === 1 ? "" : "s"}\n`);
    // REQ-LOOP-043 the plans here decide it, so a change of another place is not in it (111/D3)
    const { sharedFiles } = await import("../check/lanes.ts");
    for (const line of sharedFiles(root, cfg, want)) io.out(line + "\n");
    return 0;
  }
  const { data, rebuilt } = loadIndex(root, cfg);
  if (rebuilt) io.err("index rebuilt\n");
  // REQ-QRY-042 the lookups also read the requirements with no ID
  const entries = LOOKUPS.has(cmd) ? (await import("../index/names.ts")).withNames(data) : data.entries;
  if (cmd.includes(" ")) {
    const { runWorkflow } = await import("./workflow.ts");
    return runWorkflow({ root, cfg, data, p, io, json });
  }
  const all = !!f.all;
  switch (cmd) {
    case "status": {
      const { statusReport, statusLines, trackedHandoffNote } = await import("./status.ts");
      const r = statusReport(root, entries);
      if (json) print(r);
      else {
        // REQ-CLI-007 the next: line is the command of the decision of specctx next, so the two never disagree (030/D1)
        const { decideNext } = await import("../loop/next.ts");
        const d = decideNext(root, cfg, data);
        // REQ-HND-008 stderr only, so stdout and the exit code stay
        const tracked = trackedHandoffNote(root);
        if (tracked) io.err(`${tracked}\n`);
        // REQ-CLI-008 the next: line is dim
        io.out(statusLines(r, d.command).map((l) => (l.startsWith("next: ") ? paint("dim", l, io.tty) : l) + "\n").join(""));
      }
      return 0;
    }
    case "next": {
      // REQ-LOOP-001 the decision is a pure function of the files. --json prints the object, else the lines with next: last (024/D1).
      const { decideNext, renderNext } = await import("../loop/next.ts");
      const d = decideNext(root, cfg, data, f.change as string | undefined);
      note(io, { signal: laneSignal(d.state, f.change === undefined) });
      if (json) print(d);
      else io.out(renderNext(d).split("\n").map((l) => (l.startsWith("next: ") ? paint("dim", l, io.tty) : l)).join("\n"));
      return 0;
    }
    case "query": {
      const { queryLine } = await import("../graph/query.ts");
      const { queryRanked } = await import("../graph/query.ts");
      // REQ-QRY-034 the OR fallback says so on stderr. Stdout and the --json array keep their shape.
      const { hits, fallback } = queryRanked(entries, p.positional, {
        kind: f.kind as string | undefined, change: f.change as string | undefined, all, limit: (f.limit as number | undefined) ?? 20, exact: !!f.exact,
      });
      if (fallback) io.err("note: no entry holds every term. These entries hold some of them.\n");
      if (json) print(hits);
      else io.out(hits.map((e) => queryLine(e) + "\n").join(""));
      return 0;
    }
    case "related": {
      const { canon, ownChangeFirst } = await import("../index/canonical.ts");
      const { related, mainVersion } = await import("../graph/related.ts");
      const { changeRules } = await import("../index/changepath.ts");
      const rules = changeRules(cfg.scan.changes);
      let ids = canon(entries);
      let id = p.positional[0]!;
      let isPath = false;
      if (!ids.has(id) && !(all && entries.some((e) => e.id === id))) {
        // REQ-QRY-011 a change key or folder name is a change. REQ-QRY-005 any other input is a path in the repository.
        const { resolveFileInput, changeInput, declaredShapes } = await import("../graph/path.ts");
        const ch = changeInput(entries, id);
        if (ch) id = ch;
        else {
          const r = resolveFileInput(root, io.cwd, id, declaredShapes(cfg.ids.kinds));
          if ("error" in r) {
            io.err(`${r.error}\n`);
            return 2;
          }
          id = r.rel;
          isPath = true;
        }
      }
      // REQ-QRY-044 the change of the start decides which version of a requirement is the canonical one
      const own = ownChangeFirst(entries, [id], rules);
      ids = canon(own);
      const rows: [(typeof entries)[number], string][] = [];
      for (const [i, reason] of related(own, id, (f.depth as number | undefined) ?? 1, all, rules)) {
        // REQ-QRY-010 the pair of a main version stands for the non-canonical copy in the main spec
        if (!all && reason === `main version of ${i}`) {
          const m = mainVersion(own, i, rules);
          if (m) rows.push([m, reason]);
          continue;
        }
        const copies = all ? own.filter((e) => e.id === i) : ids.has(i) ? [ids.get(i)!] : [];
        // canonical copy first, the rest in index order
        copies.sort((a, b) => Number(!a.canonical) - Number(!b.canonical));
        for (const e of copies) rows.push([e, reason]);
      }
      if (json) print(rows.map(([e, reason]) => ({ ...e, reason })));
      else if (isPath && rows.length === 0) io.out(`no links: ${id}\n`);
      else io.out(rows.map(([e, r]) => `${e.kind}  ${e.id}  ${e.status}  ${e.file}:${e.line}  ${r}\n`).join(""));
      return 0;
    }
    case "impact": {
      // REQ-QRY-028 REQ-QRY-029 REQ-QRY-030 the requirements, tasks, and verify plan of one file
      const { resolveFileInput } = await import("../graph/path.ts");
      const { impactOf, impactLines } = await import("../graph/impact.ts");
      const r = resolveFileInput(root, io.cwd, p.positional[0]!);
      if ("error" in r) {
        io.err(`${r.error}\n`);
        return 2;
      }
      const i = impactOf(root, entries, r.rel, { archived: !!f.archived, all: !!f.all });
      if (json) print(i);
      else if (!i.requirements.length && !i.tasks.length && !i.archived.tasks) io.out(`no links: ${r.rel}\n`);
      else io.out(impactLines(i).map((l) => l + "\n").join(""));
      return 0;
    }
    case "results": {
      const { resultsOf, resultsLines } = await import("../verify/results.ts");
      const r = resultsOf(root, cfg, entries, p.positional[0]);
      if (!r) throw new UsageExit(`no change or ID ${p.positional[0]}`);
      if (json) print(r);
      else io.out(resultsLines(r, cfg.verify.junit).map((l) => l + "\n").join(""));
      return r.reports.some((x) => x.error !== null) ? 1 : 0;
    }
    case "context":
    case "bundle": {
      const { canon } = await import("../index/canonical.ts");
      const { bundle } = await import("../graph/bundle.ts");
      const { resolveInputs } = await import("../graph/input.ts");
      const ids = canon(entries);
      // REQ-QRY-018 a negative budget is a usage error (050/D11)
      if (f.budget !== undefined && (f.budget as number) < 0) throw new UsageExit("--budget must be 0 or more");
      // REQ-QRY-041 the flag selects from the task line, so a depth has no meaning with it
      const directOnly = !!f["direct-only"];
      if (directOnly && f.depth !== undefined) throw new UsageExit("--direct-only takes no --depth");
      // REQ-QRY-005 an input that is no known ID is a path in the repository
      const { declaredShapes } = await import("../graph/path.ts");
      const { wanted, paths, errors, taskId } = resolveInputs(root, io.cwd, entries, p.positional, declaredShapes(cfg.ids.kinds));
      if (errors.length) {
        io.err(errors.map((l) => l + "\n").join(""));
        // REQ-QRY-035 a free text input gets the pointer to query. An unknown ID does not.
        const { queryPointer, looksLikeWords } = await import("../graph/input.ts");
        const input = p.positional[0] ?? "";
        if (cmd === "context" && p.positional.length === 1 && errors.length === 1 && errors[0]!.startsWith("no such file: ") && looksLikeWords(input)) {
          const line = queryPointer(cfg.cli.run, p.positional);
          if (line) io.err(line + "\n");
        }
        return 2;
      }
      // REQ-QRY-041 only a task line cites the requirements
      if (directOnly && ids.get(wanted[0]!)?.kind !== "task") throw new UsageExit("--direct-only needs a task ID");
      // REQ-QRY-004 --block prints the requirement blocks verbatim and nothing else (034/D2)
      if (f.block) {
        const notReq = p.positional.filter((i) => ids.get(i)?.kind !== "req");
        if (notReq.length) {
          io.err(`not a requirement: ${notReq.join(", ")}\n`);
          return 2;
        }
        const { reqBlocks } = await import("../graph/bundle.ts");
        // REQ-JRN-012 the --block run records the ask too
        if (io.journal) {
          const { buildAsk, safeNote } = await import("../journal/query.ts");
          safeNote(io, () => buildAsk(ids, p.positional));
        }
        const text = reqBlocks(root, p.positional.map((i) => ids.get(i)!));
        // REQ-QRY-019 block mode has no budget, so budget is null and the text is complete (050/D6)
        // REQ-QRY-026 block mode has no budget, so used equals chars and no block is listed
        const n = (await import("../util/pystr.ts")).cpLen(text);
        if (json) print({ text, omitted: [], body_omitted: [], chars: n, budget: null, complete: true, used: n, blocks: [] });
        else io.out(text);
        return 0;
      }
      // 047/D5 a task input passes the entry that findTask picks, so an active task wins over an archived one
      const task = taskId === undefined ? undefined : (await import("../tasks/tasks.ts")).findTask(root, entries, taskId).entry;
      const { changeRules } = await import("../index/changepath.ts");
      const b = bundle(root, entries, wanted, (f.budget as number | undefined) ?? cfg.bundle.budget,
        (f.depth as number | undefined) ?? cfg.bundle.depth, { all, task, rules: changeRules(cfg.scan.changes), directOnly, run: cfg.cli.run });
      // REQ-JRN-002 only context emits the block signals. The sink is set only for the bin entry.
      if (cmd === "context" && io.journal) {
        const { contextSignals } = await import("../journal/signals.ts");
        for (const signal of contextSignals(entries, b)) note(io, { signal });
      }
      // REQ-JRN-009 REQ-JRN-012 REQ-JRN-015 the query record, built from the ids map above
      if (io.journal) {
        const { buildAsk, buildQuery, safeNote } = await import("../journal/query.ts");
        safeNote(io, () => (cmd === "context" ? buildQuery(ids, p.positional, b) : buildAsk(ids, p.positional)));
      }
      if (json) print(b);
      else if (b.text === "" && wanted.every((w) => paths.has(w))) io.out(wanted.map((w) => `no links: ${w}\n`).join(""));
      else io.out(b.text);
      return 0;
    }
    case "stats": {
      if (p.positional.length) throw new UsageExit("stats takes no arguments");
      const { check } = await import("../check/check.ts");
      const { manualWarnings } = await import("../check/evidence.ts");
      const { listEvidence } = await import("../tasks/evidence.ts");
      const { computeStats, statsTable } = await import("../stats/stats.ts");
      const { dayChars, writeStats } = await import("../stats/write.ts");
      // REQ-STAT-009 a write on a day that has a file uses the size of that file
      const s = computeStats(root, entries, check(root, cfg, data, true), manualWarnings(root, entries, listEvidence(root)), f.change as string | undefined, f.write ? dayChars(root) : null);
      if (f.write) {
        // under --change the file and the README keep the whole repository: the rows come from every change (067/D5)
        const whole = f.change ? computeStats(root, entries, check(root, cfg, data, true), manualWarnings(root, entries, listEvidence(root)), undefined, dayChars(root)) : s;
        const rel = writeStats(root, whole, !f.change, (m) => io.err(m));
        if (!json) io.out(`wrote ${rel}\n`);
      }
      if (json) print(s);
      else io.out(statsTable(s).map((l) => l + "\n").join(""));
      return 0;
    }
    case "check": {
      const r = await runCheck(root, cfg, data, !!f.strict);
      // REQ-CHK-004 REQ-CHK-006 the JSON keeps its shape. A finding hint is for the human form only (031/D6).
      const findings = r.findings.map(({ hint: _hint, ...rest }) => rest);
      // REQ-CHK-010 only this case computes the deferred notice. runCheck and gate stay as they are (052/D5).
      const deferred = f.strict ? (await import("../check/check.ts")).deferredOf(entries, data) : [];
      if (json) print({ baselined: r.baselined, count: findings.length, findings, warnings: r.warnings, ...(f.strict ? { deferred } : {}) });
      else io.out(checkText(r, io.tty, cfg.cli.run, deferred));
      return r.findings.length ? 1 : 0;
    }
  }
  throw new UsageExit(`unknown command: ${cmd}`);
}

async function init(p: Parsed, io: Io): Promise<number> {
  const { runInit } = await import("../init/init.ts");
  if (p.positional.length) throw new UsageExit("init takes no arguments");
  const root = resolve(io.cwd, (p.flags.root as string | undefined) ?? ".");
  const all = !!p.flags.all;
  const r = runInit(root, { schema: all || !!p.flags.schema, skills: all || !!p.flags.skills, force: !!p.flags.force });
  // REQ-CLI-010 init prints its next step with the run prefix of the config it wrote or kept (043/D1)
  const { loadConfigOrExit } = await import("./config.ts");
  const run = (() => {
    try {
      return loadConfigOrExit(root).cli.run;
    } catch {
      return defaults().cli.run;
    }
  })();
  // REQ-DIST-017 the next command comes from the state of the specs
  const { detectNext } = await import("../init/next.ts");
  const d = detectNext(root, run);
  const summary = d.summary ? `${d.summary}\n` : "";
  if (p.flags.json) io.out(JSON.stringify({ ...r, needs_id: d.needs_id, next: d.next }, null, 2) + "\n");
  else if (r.nothing) io.out("nothing to do\n" + r.notes.map((n) => `${n}\n`).join("") + summary + paint("dim", `next: ${d.next}\n`, io.tty));
  else {
    io.out(r.written.map((w) => `wrote ${w}\n`).join(""));
    io.out(r.merged.map((m) => `merged ${m}\n`).join(""));
    io.out(r.kept.map((k) => `kept ${k}\n`).join(""));
    io.out(r.notes.map((n) => `${n}\n`).join(""));
    io.out(summary);
    // REQ-CLI-007 init ends with the next step. REQ-DIST-002 a kept changed file points to --force (014/D2).
    const again = [runCommand(run, "init"), all ? "--all" : [p.flags.schema ? "--schema" : "", p.flags.skills ? "--skills" : ""].filter(Boolean).join(" "), "--force"].filter(Boolean).join(" ");
    io.out(paint("dim", `next: ${r.changed.length ? again : d.next}\n`, io.tty));
  }
  return 0;
}
