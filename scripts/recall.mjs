#!/usr/bin/env node
// REQ-STAT-006 REQ-STAT-007 REQ-STAT-008 REQ-STAT-016 REQ-STAT-017 the recall benchmark of ADR-007 item 6 (change 054).
// It runs `context <task>` of this repository's dist/cli.js once per labelled task and compares the printed entries with the labels.
// Node APIs only (ADR-001). See openspec/changes/archive/*-054-recall-benchmark/design.md for D1 to D10.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, platform, arch } from "node:os";
import { basename, dirname, join, matchesGlob, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hasLabels, isDeltaReason, labelsOf, makeContext } from "./recall-labels.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..");
const CLI = join(REPO, "dist/cli.js");
const KINDS = ["reqs", "code", "tests"];
const CANDIDATES = ["archived", "open", "archived-text"];

const USAGE = `usage:
  recall.mjs --labels <file> --root <dir> [--labels <file> --root <dir>] [--out <dir>] [--date <yyyy-mm-dd>] [--runs <n>]
  recall.mjs --labels <file> --root <dir> --check
  recall.mjs --labels <file> --check-schema
  recall.mjs --root <dir> --sample <n> --seed <s> [--candidates archived|open|archived-text] [--changes <key,key>]
Exit codes: 0 success, 2 bad input, 3 internal error.`;

class InputError extends Error {}
const fail = (msg) => {
  throw new InputError(msg);
};

function parseArgs(argv) {
  const a = { labels: [], roots: [], out: null, date: null, runs: 5, sample: null, seed: null, changes: null, candidates: "archived", check: false, checkSchema: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => {
      if (i + 1 >= argv.length) fail(`${k} needs a value`);
      return argv[++i];
    };
    if (k === "--labels") a.labels.push(resolve(v()));
    else if (k === "--root") a.roots.push(resolve(v()));
    else if (k === "--out") a.out = resolve(v());
    else if (k === "--date") a.date = v();
    else if (k === "--runs") a.runs = Number(v());
    else if (k === "--sample") a.sample = Number(v());
    else if (k === "--seed") a.seed = Number(v());
    else if (k === "--changes") a.changes = v().split(",").filter(Boolean);
    else if (k === "--candidates") a.candidates = v();
    else if (k === "--check") a.check = true;
    else if (k === "--check-schema") a.checkSchema = true;
    else if (k === "--help" || k === "-h") a.help = true;
    else fail(`unknown argument ${k}`);
  }
  if (a.date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(a.date)) fail(`--date must be yyyy-mm-dd, not ${a.date}`);
  if (!Number.isInteger(a.runs) || a.runs < 1) fail("--runs must be a whole number of 1 or more");
  if (!CANDIDATES.includes(a.candidates)) fail(`--candidates must be archived or open (or archived-text for an external repo), not ${a.candidates}`);
  return a;
}

/** The environment of a spawned command: no SPECCTX_RERUN and no GIT_ variable (054/D7). */
function cleanEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && k !== "SPECCTX_RERUN" && !k.startsWith("GIT_")) env[k] = v;
  return env;
}

function git(root, ...args) {
  const r = spawnSync("git", args, { cwd: root, env: cleanEnv(), encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) fail(`git ${args[0]} failed in ${root}: ${(r.stderr || "").trim()}`);
  return r.stdout;
}

function cli(root, args) {
  return spawnSync(process.execPath, [CLI, ...args], { cwd: root, env: cleanEnv(), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

async function scanConfig(root) {
  const { loadConfig } = await import(join(REPO, "dist/config.js"));
  const c = loadConfig(root);
  return { code: c.scan.code, tests: c.scan.tests, ignore: c.scan.ignore };
}

const matchAny = (file, globs) => globs.some((g) => matchesGlob(file, g));

/** The kind of a repo path by the scan globs of the root (054/D1), or null. */
function kindOf(file, scan) {
  if (matchAny(file, scan.ignore)) return null;
  if (matchAny(file, scan.tests)) return "tests";
  if (matchAny(file, scan.code)) return "code";
  return null;
}

function loadIndex(root) {
  const r = cli(root, ["build"]);
  if (r.status !== 0) fail(`build failed in ${root}: ${(r.stderr || "").trim()}`);
  return JSON.parse(readFileSync(join(root, ".ctx/index.json"), "utf8")).entries;
}

const keyOf = (task) => task.slice(0, task.indexOf("/"));

/**
 * The candidate tasks (054/D5). Mode archived: done tasks of archived changes whose commits edit a file under the code or tests globs.
 * It reads the commits from git log, never from tags or evidence. Mode open: open tasks of active changes, with no commit filter.
 */
function candidates(root, entries, scan, changes, mode = "archived") {
  // REQ-STAT-013 done tasks of archived changes with at least one label by the text rule. No git call.
  if (mode === "archived-text") {
    const ctx = makeContext(root, entries, (f) => kindOf(f, scan));
    const out = entries
      .filter((e) => e.kind === "task" && e.status === "done" && e.file.includes("/changes/archive/") && (!changes || changes.includes(keyOf(e.id))))
      .filter((e) => hasLabels(labelsOf(ctx, e)))
      .map((e) => e.id);
    return [...new Set(out)].sort();
  }
  if (mode === "open") {
    const out = entries.filter((e) => e.kind === "task" && e.status !== "done" && !e.file.includes("/changes/archive/") && (!changes || changes.includes(keyOf(e.id)))).map((e) => e.id);
    return [...new Set(out)].sort();
  }
  if (git(root, "rev-parse", "--is-shallow-repository").trim() === "true") fail(`${root} is a shallow clone. The sample needs the full history`);
  const byFolder = new Map();
  for (const e of entries) {
    if (e.kind !== "task" || e.status !== "done" || !e.file.includes("/changes/archive/")) continue;
    if (changes && !changes.includes(keyOf(e.id))) continue;
    const folder = dirname(e.file);
    if (!byFolder.has(folder)) byFolder.set(folder, []);
    byFolder.get(folder).push(e.id);
  }
  const out = [];
  for (const [folder, ids] of [...byFolder].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const name = basename(folder).replace(/^\d{4}-\d{2}-\d{2}-/, "");
    const shas = git(root, "log", "--format=%H", "--", folder, `openspec/changes/${name}`).split("\n").filter(Boolean);
    if (shas.length === 0) continue;
    const files = git(root, "show", "--name-only", "--pretty=format:", ...shas).split("\n").filter(Boolean);
    if (files.some((f) => kindOf(f, scan) !== null)) out.push(...ids);
  }
  return [...new Set(out)].sort();
}

/** A seeded pick of n IDs from the sorted candidates (mulberry32 and Fisher-Yates), printed in sorted order. */
function pick(ids, n, seed) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n).sort();
}

const isStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === "string");

/** 054/D4 the fields of a label file. */
function checkSchema(file) {
  const name = basename(file);
  let d;
  try {
    d = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    fail(`${name}: not a JSON file (${e.message})`);
  }
  for (const [k, t] of [["repo", "string"], ["budget", "number"], ["seed", "number"], ["sample", "number"]]) if (typeof d[k] !== t) fail(`${name}: the field ${k} must be a ${t}`);
  if (d.commit !== undefined && typeof d.commit !== "string") fail(`${name}: the field commit must be a string`);
  if (d.changes !== undefined && !isStrings(d.changes)) fail(`${name}: the field changes must be a list of strings`);
  if (d.candidates !== undefined && !CANDIDATES.includes(d.candidates)) fail(`${name}: the field candidates must be archived or open, or archived-text`);
  if (d.candidates === "open" && typeof d.commit !== "string") fail(`${name}: candidates open needs the field commit. The open tasks change as the project moves on`);
  if (d.candidates === "archived-text" && typeof d.commit !== "string") fail(`${name}: candidates archived-text needs the field commit. The pin is the frozen state`);
  if (d.target !== undefined && typeof d.target !== "number") fail(`${name}: the field target must be a number`);
  if (!Array.isArray(d.tasks) || d.tasks.length === 0) fail(`${name}: the field tasks must be a list that is not empty`);
  for (const t of d.tasks) {
    if (typeof t.task !== "string") fail(`${name}: a task misses the field task`);
    for (const k of KINDS) if (!isStrings(t[k])) fail(`${name}: task ${t.task} misses the field ${k}`);
    if (typeof t.note !== "string") fail(`${name}: task ${t.task} misses the field note`);
  }
  if (d.tasks.length !== d.sample) fail(`${name}: the field sample is ${d.sample}, but the file holds ${d.tasks.length} tasks`);
  return d;
}

/** 054/D4 the four checks against the root. */
async function checkAgainst(file, d, root) {
  const name = basename(file);
  if (!existsSync(join(root, "openspec"))) fail(`${name}: ${root} is not an OpenSpec project`);
  const head = git(root, "rev-parse", "HEAD").trim();
  if (d.commit !== undefined && d.commit !== head) fail(`${name}: commit ${d.commit} is not HEAD ${head} of ${root}`);
  const scan = await scanConfig(root);
  const entries = loadIndex(root);
  const tasks = new Set(entries.filter((e) => e.kind === "task").map((e) => e.id));
  const reqs = new Set(entries.filter((e) => e.kind === "req").map((e) => e.id));
  for (const t of d.tasks) if (!tasks.has(t.task)) fail(`${name}: task ${t.task} is not in the index of ${root}`);
  for (const t of d.tasks) {
    for (const r of t.reqs) if (!reqs.has(r)) fail(`${name}: task ${t.task} names ${r}, which is not in the index`);
    for (const k of ["code", "tests"])
      for (const f of t[k]) {
        if (!existsSync(join(root, f))) fail(`${name}: task ${t.task} names ${f}, which does not exist`);
        if (kindOf(f, scan) !== k) fail(`${name}: task ${t.task} lists ${f} under ${k}, but the scan globs make it ${kindOf(f, scan) ?? "no scanned file"}`);
      }
  }
  const want = pick(candidates(root, entries, scan, d.changes ?? null, d.candidates ?? "archived"), d.sample, d.seed);
  const have = d.tasks.map((t) => t.task).sort();
  if (want.join(",") !== have.join(",")) fail(`${name}: the tasks are not the seeded sample. sample ${d.sample} seed ${d.seed} gives ${want.join(", ")}`);
  return head;
}

/**
 * 054/D2 the header lines of the text. The truncated line never matches.
 * REQ-STAT-007 a header also says if its line ends with the marker and if it is a `named by` card (060/D7).
 */
function headers(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (!line.startsWith("-- ")) continue;
    const f = line.slice(3).split(" | ");
    const loc = f[1] ?? "";
    const at = loc.lastIndexOf(":");
    out.push({ id: f[0], path: at < 0 ? loc : loc.slice(0, at), marked: line.endsWith(" | body omitted"), named: (f[3] ?? "").startsWith("named by "), reason: f[3] ?? "" });
  }
  return out;
}

function context(root, task, budget) {
  const t0 = process.hrtime.bigint();
  const r = cli(root, ["context", task, "--json", "--budget", String(budget)]);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  if (r.status !== 0) {
    const e = new Error(`context ${task} exited ${r.status} in ${root}: ${(r.stderr || "").trim()}`);
    throw e;
  }
  return { json: JSON.parse(r.stdout), ms };
}

const round = (x) => (x === null ? null : Math.round(x * 1e4) / 1e4);
const ratio = (a, b) => (b === 0 ? null : round(a / b));

function p95(values) {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  return round(s[Math.max(0, Math.ceil(0.95 * s.length) - 1)]);
}

function median(values) {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** REQ-STAT-017 the first four words of five or more letters of the task line in the index (087/D7). */
function queryWords(title) {
  return (title.match(/\p{L}{5,}/gu) ?? []).slice(0, 4);
}

/** REQ-STAT-017 one timed `query` run. The IDs are the first column of each output line. A failed run gives no IDs. */
function queryRun(root, words) {
  const t0 = process.hrtime.bigint();
  const r = cli(root, ["query", ...words, "--kind", "req", "--limit", "10"]);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const ids = r.status === 0 ? r.stdout.split("\n").filter(Boolean).map((l) => l.split(/\s+/)[0]) : [];
  return { ids, ms };
}

function score(file, d, root, head, runs) {
  const timed = [];
  const perTask = [];
  const labels = { total: 0, reqs: 0, code: 0, tests: 0 };
  const matched = { total: 0, reqs: 0, code: 0, tests: 0 };
  // REQ-STAT-007 the matches whose header ends with the marker, and the matches that need no `named by` card
  const cardOnly = { total: 0, reqs: 0, code: 0, tests: 0 };
  const unnamed = { total: 0, reqs: 0, code: 0, tests: 0 };
  // REQ-STAT-016 the matches that need no delta card, and the matches that only a delta card gives, by `delta of` and `delta in`
  const noDelta = { total: 0, reqs: 0, code: 0, tests: 0 };
  const deltaMatches = { delta_of: 0, delta_in: 0 };
  // REQ-STAT-017 the timed query runs and the requirement labels that the first 10 lines show
  const index = new Map(loadIndex(root).filter((e) => e.kind === "task").map((e) => [e.id, e.title]));
  const queryTimed = [];
  const queryWordsOf = {};
  const queryHits = { shown: 0, labels: 0 };
  let citedBodyLost = 0;
  // REQ-STAT-008 body_recall: the labelled requirements that the task cites, and the ones among them whose full body printed
  const bodies = { cited: 0, printed: 0 };
  let omittedIds = 0;
  let truncatedIds = 0;
  // REQ-STAT-018 the labelled requirements whose every header ends with the marker, one `bundle <ID>` call each
  let labelledBodyLost = 0;
  // REQ-STAT-019 printed and lost bodies by the reason class of the header, summed over the tasks
  const byReason = { ref: { printed: 0, lost: 0 }, delta: { printed: 0, lost: 0 }, other: { printed: 0, lost: 0 } };
  context(root, d.tasks[0].task, d.budget); // warm-up
  for (const t of d.tasks) {
    const { json } = context(root, t.task, d.budget);
    const h = headers(json.text);
    // a cited requirement of this task whose card lost its body
    const lost = h.filter((x) => x.marked && x.reason === `ref from ${t.task}`).length;
    citedBodyLost += lost;
    for (const x of h) byReason[x.reason.startsWith("ref from ") ? "ref" : isDeltaReason(x.reason) ? "delta" : "other"][x.marked ? "lost" : "printed"]++;
    const misses = [];
    let taskBodyLost = 0;
    let citedLabelled = 0;
    let bodyPrinted = 0;
    let hit = 0;
    let all = 0;
    for (const k of KINDS)
      for (const label of t[k]) {
        all++;
        labels.total++;
        labels[k]++;
        const found = h.filter((x) => (k === "reqs" ? x.id === label : x.path === label));
        const cites = k === "reqs" ? found.filter((x) => x.reason === `ref from ${t.task}`) : [];
        if (k === "reqs" && found.length && found.every((x) => x.marked)) taskBodyLost++;
        if (cites.length) {
          citedLabelled++;
          if (cites.some((x) => !x.marked)) bodyPrinted++;
        }
        if (found.length) {
          hit++;
          matched.total++;
          matched[k]++;
          if (found.every((x) => x.marked)) {
            cardOnly.total++;
            cardOnly[k]++;
          }
          if (found.some((x) => !isDeltaReason(x.reason))) {
            noDelta.total++;
            noDelta[k]++;
          } else if (found.some((x) => x.reason.startsWith("delta of "))) deltaMatches.delta_of++;
          else deltaMatches.delta_in++;
          if (found.some((x) => !x.named)) {
            unnamed.total++;
            unnamed[k]++;
          }
        } else misses.push(label);
      }
    labelledBodyLost += taskBodyLost;
    bodies.cited += citedLabelled;
    bodies.printed += bodyPrinted;
    omittedIds += json.body_omitted.length;
    truncatedIds += json.omitted.length;
    for (let i = 0; i < runs; i++) timed.push(context(root, t.task, d.budget).ms);
    const words = queryWords(index.get(t.task) ?? "");
    queryWordsOf[t.task] = words;
    if (words.length) {
      const first = queryRun(root, words);
      queryHits.labels += t.reqs.length;
      queryHits.shown += t.reqs.filter((r) => first.ids.includes(r)).length;
      queryTimed.push(first.ms);
      for (let i = 1; i < runs; i++) queryTimed.push(queryRun(root, words).ms);
    }
    perTask.push({ task: t.task, chars: json.chars, matched: hit, total: all, cited_body_lost: lost, labelled_body_lost: taskBodyLost, cited_labelled: citedLabelled, body_printed: bodyPrinted, misses });
  }
  const chars = perTask.map((t) => t.chars);
  return {
    repo: d.repo,
    root_commit: head,
    labels_file: basename(file),
    labels_sha256: createHash("sha256").update(readFileSync(file)).digest("hex"),
    budget: d.budget,
    tasks: d.tasks.length,
    labels,
    matched,
    recall: ratio(matched.total, labels.total),
    recall_by_kind: Object.fromEntries(KINDS.map((k) => [k, ratio(matched[k], labels[k])])),
    card_only: cardOnly,
    cited_body_lost: citedBodyLost,
    body_recall: ratio(bodies.printed, bodies.cited),
    body_counts: bodies,
    labelled_body_lost: labelledBodyLost,
    labelled_body_lost_mean: round(labelledBodyLost / d.tasks.length),
    bodies_by_reason: byReason,
    // the proxy of ADR-010 item 1: the mean count of body_omitted IDs for one context run, and of IDs cut to truncated
    body_omitted_mean: round(omittedIds / d.tasks.length),
    truncated_mean: round(truncatedIds / d.tasks.length),
    // REQ-STAT-016 recall without the delta cards, and the matches that depend on a delta (087/D6)
    matched_without_delta: noDelta,
    recall_without_delta: ratio(noDelta.total, labels.total),
    recall_without_delta_by_kind: Object.fromEntries(KINDS.map((k) => [k, ratio(noDelta[k], labels[k])])),
    delta_matches: deltaMatches,
    delta_share: ratio(matched.total - noDelta.total, matched.total),
    // REQ-STAT-017 query_p95_ms and query_recall_at_10 from the same four words for each task (087/D7)
    query_p95_ms: p95(queryTimed),
    query_recall_at_10: ratio(queryHits.shown, queryHits.labels),
    query_words: queryWordsOf,
    matched_without_named: unnamed,
    recall_without_named: ratio(unnamed.total, labels.total),
    recall_without_named_by_kind: Object.fromEntries(KINDS.map((k) => [k, ratio(unnamed[k], labels[k])])),
    // REQ-STAT-015 the median labels per task, the target, and the gap of each headline figure (085/D9)
    median_labels: median(perTask.map((t) => t.total)),
    archived_only: d.candidates === "archived-text",
    target: d.target ?? null,
    headline: headline(d.target ?? null, ratio(matched.reqs, labels.reqs), ratio(unnamed.code, labels.code), ratio(unnamed.tests, labels.tests)),
    complete: perTask.filter((t) => t.misses.length === 0).length,
    chars: { median: median(chars), max: Math.max(...chars) },
    runs,
    p95_ms: p95(timed),
    per_task: perTask,
  };
}

/** REQ-STAT-015 requirements with raw recall, code and tests without the named by cards. A gap is the target minus the figure. */
function headline(target, reqs, code, tests) {
  const one = (v) => ({ value: v, gap: target === null || v === null ? null : round(target - v), met: target === null || v === null ? null : v >= target });
  return { reqs: one(reqs), code: one(code), tests: one(tests) };
}

const show = (x) => (x === null ? "n/a" : x.toFixed(2));

function markdown(r) {
  const out = [`# Recall benchmark ${r.date}`, "", "`scripts/recall.mjs` wrote this file (REQ-STAT-006). Recall counts the labels that a `context <task>` header line names, within the budget.", ""];
  out.push(`- Machine: ${r.platform} ${r.arch}, ${r.cpu}. Node ${r.node}.`);
  out.push(`- spec-ctx commit: ${r.spec_ctx_commit}.`);
  out.push("");
  for (const x of r.repos) {
    out.push(`## ${x.repo}`, "");
    out.push(`- Root commit: ${x.root_commit}. Labels: \`${x.labels_file}\`, sha256 ${x.labels_sha256}.`);
    out.push(`- Budget: ${x.budget} chars. Timed runs per task: ${x.runs}.`, "");
    out.push("| recall | reqs | code | tests | card_only | complete tasks | labels | median chars | max chars | p95 ms | query p95 ms |");
    out.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
    const co = x.card_only;
    out.push(
      `| ${show(x.recall)} (${x.matched.total}/${x.labels.total}) | ${show(x.recall_by_kind.reqs)} (${x.matched.reqs}/${x.labels.reqs}) | ${show(x.recall_by_kind.code)} (${x.matched.code}/${x.labels.code}) | ${show(x.recall_by_kind.tests)} (${x.matched.tests}/${x.labels.tests}) | ${co.total} (reqs ${co.reqs}, code ${co.code}, tests ${co.tests}) | ${x.complete} of ${x.tasks} | ${x.labels.total} | ${x.chars.median} | ${x.chars.max} | ${x.p95_ms} | ${x.query_p95_ms} |`,
    );
    out.push("", `Median labels per task: ${x.median_labels}.`);
    if (x.archived_only) out.push("", "The sample holds archived tasks only. A low requirement recall reflects archived deltas without IDs. It does not describe active tasks.");
    if (x.target !== null) {
      const row = (k, v) => `${k} ${show(v.value)} (gap ${v.gap === null ? "n/a" : v.gap.toFixed(2)}${v.met === false ? ", not met" : ""}).`;
      out.push("", `Target ${show(x.target)}. ${row("Requirements", x.headline.reqs)} ${row("Code without named cards", x.headline.code)} ${row("Tests without named cards", x.headline.tests)}`);
    }
    out.push("", `Without the delta cards: recall ${show(x.recall_without_delta)} (${x.matched_without_delta.total}/${x.labels.total}), reqs ${show(x.recall_without_delta_by_kind.reqs)}, code ${show(x.recall_without_delta_by_kind.code)}, tests ${show(x.recall_without_delta_by_kind.tests)}. Matches that depend on a delta: ${x.matched.total - x.matched_without_delta.total} of ${x.matched.total} (share ${show(x.delta_share)}). By \`delta of\`: ${x.delta_matches.delta_of}. By \`delta in\`: ${x.delta_matches.delta_in}.`);
    out.push("", `query_recall_at_10 ${show(x.query_recall_at_10)}. query_p95_ms ${x.query_p95_ms}.`);
    out.push("", `Without the \`named by\` cards: recall ${show(x.recall_without_named)} (${x.matched_without_named.total}/${x.labels.total}), code ${show(x.recall_without_named_by_kind.code)}, tests ${show(x.recall_without_named_by_kind.tests)}. Cited requirements that lost their body: ${x.cited_body_lost}. body_recall ${show(x.body_recall)} (${x.body_counts.printed}/${x.body_counts.cited}). Mean body_omitted IDs per run: ${x.body_omitted_mean}. Mean truncated IDs per run: ${x.truncated_mean}.`);
    // REQ-STAT-018 REQ-STAT-019 labelled requirements that lost their body, and the bodies by reason class
    const r = x.bodies_by_reason;
    out.push("", `labelled_body_lost ${x.labelled_body_lost}. labelled_body_lost_mean ${x.labelled_body_lost_mean}. bodies_by_reason: ref ${r.ref.printed} printed and ${r.ref.lost} lost, delta ${r.delta.printed} printed and ${r.delta.lost} lost, other ${r.other.printed} printed and ${r.other.lost} lost.`);
    out.push("", "| task | matched | chars | misses |", "| --- | --- | --- | --- |");
    for (const t of x.per_task) out.push(`| ${t.task} | ${t.matched} of ${t.total} | ${t.chars} | ${t.misses.length ? t.misses.map((m) => `\`${m}\``).join(", ") : "none"} |`);
    out.push("");
  }
  return out.join("\n");
}

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function main(argv) {
  const a = parseArgs(argv);
  if (a.help) {
    process.stdout.write(USAGE + "\n");
    return 0;
  }
  if (!existsSync(CLI)) fail(`${CLI} is missing. Run: bun run build`);
  if (a.sample !== null) {
    if (a.roots.length !== 1 || !Number.isInteger(a.seed) || !Number.isInteger(a.sample)) fail("--sample needs one --root, a whole --sample, and a whole --seed");
    const root = a.roots[0];
    const scan = await scanConfig(root);
    process.stdout.write(pick(candidates(root, loadIndex(root), scan, a.changes, a.candidates), a.sample, a.seed).map((t) => t + "\n").join(""));
    return 0;
  }
  if (a.labels.length === 0) fail("give --labels <file>");
  const files = a.labels.map((f) => [f, checkSchema(f)]);
  if (a.checkSchema) {
    process.stdout.write(files.map(([f]) => `schema ok: ${basename(f)}\n`).join(""));
    return 0;
  }
  if (a.roots.length !== a.labels.length) fail("give one --root for each --labels");
  const heads = [];
  for (const [i, [f, d]] of files.entries()) heads.push(await checkAgainst(f, d, a.roots[i]));
  if (a.check) {
    process.stdout.write(files.map(([f]) => `check ok: ${basename(f)}\n`).join(""));
    return 0;
  }
  const report = {
    date: a.date ?? today(),
    node: process.versions.node,
    platform: platform(),
    arch: arch(),
    cpu: cpus()[0]?.model ?? "unknown",
    spec_ctx_commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: REPO, env: cleanEnv(), encoding: "utf8" }).trim(),
    repos: files.map(([f, d], i) => score(f, d, a.roots[i], heads[i], a.runs)),
  };
  const out = a.out ?? join(REPO, "docs/metrics");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `recall-${report.date}.json`), JSON.stringify(report, null, 2) + "\n");
  writeFileSync(join(out, `recall-${report.date}.md`), markdown(report));
  for (const x of report.repos) process.stdout.write(`${x.repo}: recall ${show(x.recall)} (${x.matched.total}/${x.labels.total}), p95 ${x.p95_ms} ms\n`);
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    process.stderr.write(`recall: ${e.message}\n`);
    process.exit(e instanceof InputError ? 2 : 3);
  },
);
