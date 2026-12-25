#!/usr/bin/env node
// REQ-STAT-012 REQ-STAT-014 REQ-STAT-021 the label generator, the check, the setup, and the run with no adopt of the external recall benchmark (change 085, D7).
// It spawns the dist/cli.js of this repository. The label rule is in recall-labels.mjs. Node APIs only (ADR-001).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, matchesGlob, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hasLabels, labelsOf, makeContext, SCAN } from "./recall-labels.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..");
const CLI = join(REPO, "dist/cli.js");
const RECALL = join(HERE, "recall.mjs");
/** REQ-STAT-021 the share of the labelled requirements that need a card in a project with no IDs. */
const NAMES_TARGET = 0.95;

const USAGE = `usage:
  recall-external.mjs --prepare --root <dir> [--labels <file>]
  recall-external.mjs --generate --root <dir> --repo <name> --url <url> --seed <n> [--sample <n>] [--target <x>] [--license <id>] [--out <file>]
  recall-external.mjs --check --labels <file> --root <dir>
  recall-external.mjs --names --labels <file> --root <dir> --raw <clone that no command touched>
Exit codes: 0 success, 1 under the target of --names, 2 bad input, 3 internal error.`;

class InputError extends Error {}
const fail = (msg) => {
  throw new InputError(msg);
};

function parseArgs(argv) {
  const a = { mode: null, root: null, raw: null, labels: null, repo: null, url: null, seed: null, sample: 20, target: 0.9, license: null, out: null };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => {
      if (i + 1 >= argv.length) fail(`${k} needs a value`);
      return argv[++i];
    };
    if (k === "--prepare" || k === "--generate" || k === "--check" || k === "--names") a.mode = k.slice(2);
    else if (k === "--root") a.root = resolve(v());
    else if (k === "--raw") a.raw = resolve(v());
    else if (k === "--labels") a.labels = resolve(v());
    else if (k === "--repo") a.repo = v();
    else if (k === "--url") a.url = v();
    else if (k === "--seed") a.seed = Number(v());
    else if (k === "--sample") a.sample = Number(v());
    else if (k === "--target") a.target = Number(v());
    else if (k === "--license") a.license = v();
    else if (k === "--out") a.out = resolve(v());
    else if (k === "--help" || k === "-h") a.help = true;
    else fail(`unknown argument ${k}`);
  }
  return a;
}

function cleanEnv() {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && k !== "SPECCTX_RERUN" && !k.startsWith("GIT_")) env[k] = v;
  return env;
}

const spawn = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, env: cleanEnv(), encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const cli = (root, args) => spawn(process.execPath, [CLI, ...args], root);

function head(root) {
  const r = spawn("git", ["rev-parse", "HEAD"], root);
  if (r.status !== 0) fail(`${root} is not a git project: ${(r.stderr || "").trim()}`);
  return r.stdout.trim();
}

const tomlList = (v) => `[${v.map((x) => JSON.stringify(x)).join(", ")}]`;

/** 085/D4 the whole [scan] table. A table with some keys turns the other scans off, so it holds every key. */
function scanToml(scan) {
  return ["[scan]", ...Object.entries(scan).map(([k, v]) => `${k} = ${tomlList(v)}`), ""].join("\n");
}

function readLabels(file) {
  if (!existsSync(file)) fail(`${file} does not exist`);
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    return fail(`${basename(file)}: not a JSON file (${e.message})`);
  }
}

/** REQ-STAT-014 write the scan table, run adopt, build the index. */
function prepare(root, scan) {
  if (!existsSync(join(root, "openspec"))) fail(`${root} is not an OpenSpec project`);
  writeFileSync(join(root, "spec-ctx.toml"), scanToml(scan));
  const a = cli(root, ["adopt"]);
  if (a.status !== 0) fail(`adopt exited ${a.status} in ${root}: ${(a.stdout + a.stderr).trim().slice(0, 400)}`);
  const b = cli(root, ["build"]);
  if (b.status !== 0) fail(`build failed in ${root}: ${(b.stderr || "").trim()}`);
}

const entriesOf = (root) => JSON.parse(readFileSync(join(root, ".ctx/index.json"), "utf8")).entries;

const matchAny = (file, globs) => globs.some((g) => matchesGlob(file, g));
const kindFn = (scan) => (file) => (matchAny(file, scan.ignore) ? null : matchAny(file, scan.tests) ? "tests" : matchAny(file, scan.code) ? "code" : null);

function mainTitles(root, entries) {
  const out = new Map();
  const lines = new Map();
  for (const e of entries) {
    if (e.kind !== "req") continue;
    if (!lines.has(e.file)) lines.set(e.file, readFileSync(join(root, e.file), "utf8").split("\n"));
    out.set(e.id, (lines.get(e.file)[e.line - 1] ?? "").replace(/^###\s+Requirement:\s*/, "").replace(/^\[?REQ-[A-Z0-9]+-\d+\]?\s*/, ""));
  }
  return out;
}

/** 085/D7 the label file of one root, as an object. The same input gives the same object. */
function generate(root, o) {
  const commit = head(root);
  const b = cli(root, ["build"]);
  if (b.status !== 0) fail(`build failed in ${root}: ${(b.stderr || "").trim()}`);
  const entries = entriesOf(root);
  const scan = SCAN;
  const pick = spawn(process.execPath, [RECALL, "--root", root, "--sample", String(o.sample), "--seed", String(o.seed), "--candidates", "archived-text"], root);
  if (pick.status !== 0) fail(`the sample failed: ${(pick.stderr || "").trim()}`);
  const ids = pick.stdout.split("\n").filter(Boolean);
  if (ids.length < o.sample) fail(`${o.repo} has ${ids.length} candidate tasks, fewer than the sample ${o.sample}`);
  const ctx = makeContext(root, entries, kindFn(scan));
  const titles = mainTitles(root, entries);
  const total = { headers: 0, paths: 0 };
  const tasks = ids.map((id) => {
    const l = labelsOf(ctx, entries.find((e) => e.kind === "task" && e.id === id));
    total.headers += l.dropped.headers;
    total.paths += l.dropped.paths;
    const named = l.reqs.map((r) => `${r} "${titles.get(r) ?? ""}"`).join("; ");
    return { task: id, reqs: l.reqs, code: l.code, tests: l.tests, note: `Rule 085/D3 on the task text and the delta. Requirements: ${named || "none"}. Dropped ${l.dropped.headers} delta headers and ${l.dropped.paths} paths.` };
  });
  const pkg = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8"));
  return {
    repo: o.repo,
    url: o.url,
    license: o.license,
    commit,
    tool: pkg.version,
    budget: 8000,
    seed: o.seed,
    sample: o.sample,
    candidates: "archived-text",
    target: o.target,
    scan,
    dropped: total,
    tasks,
  };
}

const text = (d) => JSON.stringify(d, null, 2) + "\n";

/** The first difference between two label objects, or null. `tool` is out of the compare (085/D5). */
function firstDiff(a, b) {
  const strip = ({ tool, ...rest }) => rest;
  const x = strip(a);
  const y = strip(b);
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
    if (k === "tasks") continue;
    if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) return `the field ${k} differs`;
  }
  const have = x.tasks.map((t) => t.task);
  const want = y.tasks.map((t) => t.task);
  if (have.join(",") !== want.join(",")) return `the tasks differ: the file has ${have.join(", ")} and the rule gives ${want.join(", ")}`;
  for (const [i, t] of x.tasks.entries()) if (JSON.stringify(t) !== JSON.stringify(y.tasks[i])) return `task ${t.task} differs: the labels or the note changed`;
  return null;
}

/**
 * REQ-STAT-021 run `context` on each labelled task of a clone with no config and no IDs. The label IDs come from the
 * adopted copy. `adopt` adds no line, so `file:line` names one requirement in both copies.
 */
function names(d, root, raw) {
  const changes = () => spawn("git", ["status", "--porcelain"], raw).stdout.split("\n").filter(Boolean);
  if (head(raw) !== d.commit) fail(`${raw} is not at commit ${d.commit}`);
  if (changes().length) fail(`${raw} has changes before the run: ${changes()[0].trim()}`);
  const place = new Map(entriesOf(root).filter((e) => e.kind === "req" && e.change === "main").map((e) => [e.id, `${e.file}:${e.line}`]));
  const missed = [];
  for (const t of d.tasks) {
    const r = cli(raw, ["context", t.task, "--json"]);
    const shown = new Set(r.status === 0 ? JSON.parse(r.stdout).blocks.map((b) => `${b.file}:${b.line}`) : []);
    for (const id of t.reqs) if (!shown.has(place.get(id))) missed.push(`no card: ${t.task} ${id}`);
  }
  const total = d.tasks.reduce((n, t) => n + t.reqs.length, 0);
  const have = total - missed.length;
  const changed = changes().map((l) => `changed: ${l.trim()}`);
  process.stdout.write([`${d.repo}: ${have} of ${total} labelled requirements have a card with no adopt`, ...missed, ...changed, ""].join("\n"));
  return have < NAMES_TARGET * total || changed.length ? 1 : 0;
}

async function main(argv) {
  const a = parseArgs(argv);
  if (a.help || a.mode === null) {
    process.stdout.write(USAGE + "\n");
    return a.help ? 0 : 2;
  }
  if (!existsSync(CLI)) fail(`${CLI} is missing. Run: bun run build`);
  if (a.root === null) fail("give --root <dir>");
  if (a.mode === "prepare") {
    prepare(a.root, a.labels ? (readLabels(a.labels).scan ?? SCAN) : SCAN);
    process.stdout.write(`prepared: ${a.root}\n`);
    return 0;
  }
  if (a.mode === "generate") {
    if (!a.repo || !a.url || !Number.isInteger(a.seed) || !Number.isInteger(a.sample)) fail("--generate needs --repo, --url, --seed, and a whole --sample");
    const d = generate(a.root, a);
    if (a.out) writeFileSync(a.out, text(d));
    else process.stdout.write(text(d));
    return 0;
  }
  if (!a.labels) fail(`--${a.mode} needs --labels <file>`);
  const d = readLabels(a.labels);
  if (a.mode === "names") return names(d, a.root, a.raw ?? fail("--names needs --raw <dir>"));
  const at = head(a.root);
  if (d.commit !== at) fail(`${basename(a.labels)}: commit ${d.commit} is not HEAD ${at} of ${a.root}`);
  const again = generate(a.root, { repo: d.repo, url: d.url, license: d.license, seed: d.seed, sample: d.sample, target: d.target });
  const diff = firstDiff(d, again);
  if (diff) fail(`${basename(a.labels)} is not what the rule gives: ${diff}`);
  process.stdout.write(`check ok: ${basename(a.labels)}\n`);
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    process.stderr.write(`recall-external: ${e.message}\n`);
    process.exit(e instanceof InputError ? 2 : 3);
  },
);
