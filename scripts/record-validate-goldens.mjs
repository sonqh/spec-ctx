#!/usr/bin/env node
// REQ-CHK-014 records the output of the pinned OpenSpec CLI on the fixture repos under tests/fixtures/validate/.
// --list   print the fixtures and exit 1 when a rule has no failing or no passing fixture. It reads no network.
// --compare --version <v>  run upstream at that version, diff against expected.json, write nothing. SPECCTX_UPSTREAM_CMD replaces npx here only.
//   A case in known-diffs.json gives no line when its exit, verdicts, and sha256 match (REQ-GOV-031).
// --record run `validate --all --strict --json` of the pinned release in each fixture and write expected.json. Only a human runs this.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseMode, report, upstreamCmd } from "./upstream-lib.mjs";

const PINNED = "@fission-ai/openspec@2.2.0";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "tests", "fixtures", "validate");
let parsed;
try {
  parsed = parseMode(process.argv.slice(2));
} catch (e) {
  console.error(`usage: record-validate-goldens.mjs --list | --record | --compare --version <v> (${e.message})`);
  process.exit(e.exitCode ?? 2);
}
const mode = `--${parsed.mode}`;

const cases = () => readdirSync(root).filter((n) => statSync(join(root, n)).isDirectory()).sort();

function list() {
  const rules = JSON.parse(readFileSync(join(root, "rules.json"), "utf8"));
  const names = new Set(cases());
  const problems = [];
  const used = new Set();
  for (const [rule, { fail = [], pass = [] }] of Object.entries(rules)) {
    if (!fail.length) problems.push(`rule has no failing fixture: ${rule}`);
    if (!pass.length) problems.push(`rule has no passing fixture: ${rule}`);
    for (const n of [...fail, ...pass]) {
      used.add(n);
      if (!names.has(n)) problems.push(`missing fixture ${n} for rule: ${rule}`);
    }
  }
  for (const n of names) if (!used.has(n)) problems.push(`fixture in no rule: ${n}`);
  console.log(`${names.size} fixtures, ${Object.keys(rules).length} rules`);
  for (const n of names) console.log(n);
  for (const p of problems) console.error(p);
  return problems.length ? 1 : 0;
}

/** The problem with one parsed upstream result, or null. REQ-GOV-031 each item needs a string type and id and a boolean valid. */
function shapeProblem(out) {
  if (out === null || typeof out !== "object" || Array.isArray(out)) return "the JSON on stdout is not an object";
  if ("exit" in out) return "the JSON on stdout holds the reserved field exit";
  if (!Array.isArray(out.items)) return "no items in the JSON on stdout";
  for (const item of out.items) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return "an item is not an object";
    if (typeof item.type !== "string" || typeof item.id !== "string" || typeof item.valid !== "boolean") return "an item needs a string type and id and a boolean valid";
  }
  return null;
}

/**
 * Run one fixture with a command. Give { result } with result = { exit, ...out }, or { failure } with one line of text.
 * REQ-GOV-031 a spawn error, a signal, no exit status, no stdout, bad JSON, and a bad shape are failures. A failure never gets a sha256.
 * The process status is the only source of exit.
 */
function runCase(name, c) {
  const r = spawnSync(c.cmd, [...c.args, "validate", "--all", "--strict", "--json", "--no-interactive"], {
    cwd: join(root, name), encoding: "utf8", env: { ...process.env, ...c.env, OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" },
  });
  if (r.error) return { failure: `${name}: ${r.error.message}` };
  if (r.signal || r.status === null) return { failure: `${name}: upstream ended with signal ${r.signal ?? "none"} and no exit status` };
  const stdout = r.stdout ?? "";
  const start = stdout.indexOf("{");
  if (start < 0) return { failure: `${name}: no JSON on stdout` };
  let out;
  try {
    out = JSON.parse(stdout.slice(start));
  } catch (e) {
    return { failure: `${name}: bad JSON on stdout (${e.message})` };
  }
  const problem = shapeProblem(out);
  if (problem) return { failure: `${name}: ${problem}` };
  for (const item of out.items) delete item.durationMs;
  delete out.root;
  return { result: { exit: r.status, ...out } };
}

function record() {
  for (const name of cases()) {
    const run = runCase(name, { cmd: "npx", args: ["-y", PINNED], env: {} });
    if (run.failure) { console.error(run.failure); return 1; }
    const { exit, ...out } = run.result;
    writeFileSync(join(root, name, "expected.json"), JSON.stringify({ openspec: PINNED, exit, ...out }, null, 2) + "\n");
    console.log(`${name}: exit ${exit}`);
  }
  return 0;
}

// REQ-GOV-031 the known differences of the validate set. A missing file is empty. `version` in an entry is for the reader only: the code never checks it.
function knownDiffs() {
  const p = join(root, "known-diffs.json");
  if (!existsSync(p)) return [];
  const entries = JSON.parse(readFileSync(p, "utf8")).entries;
  if (!Array.isArray(entries)) throw new Error("entries is not a list");
  entries.forEach((e, n) => {
    const bad = e === null || typeof e !== "object" || Array.isArray(e) || typeof e.case !== "string" || e.case === ""
      || typeof e.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(e.sha256) || typeof e.reason !== "string" || e.reason.trim() === "";
    if (bad) throw new Error(`entry ${n} needs a case, a sha256 of 64 hex digits, and a reason`);
  });
  return entries;
}

/** The sorted (type, id, valid) tuples of a result. JSON keeps the types, so "false" and false differ. */
const verdicts = (out) => JSON.stringify(out.items.map((i) => JSON.stringify([i.type, i.id, i.valid])).sort());

// REQ-GOV-022 compare mode: run upstream at one version, diff against expected.json, write nothing.
// REQ-GOV-031 a difference gives no line only when its exit and verdicts equal the golden and an entry holds its case and sha256.
function compare(version) {
  const c = upstreamCmd(version);
  let known;
  try {
    known = knownDiffs();
  } catch (e) {
    return report([`validate/known-diffs.json: ${e.message}`]);
  }
  const lines = [];
  for (const name of cases()) {
    const run = runCase(name, c);
    if (run.failure) { lines.push(`validate/${run.failure.split("\n")[0]}`); continue; }
    const got = run.result;
    const { openspec, ...want } = JSON.parse(readFileSync(join(root, name, "expected.json"), "utf8"));
    const text = JSON.stringify(got);
    if (text === JSON.stringify(want)) continue;
    const digest = createHash("sha256").update(text, "utf8").digest("hex");
    const sameVerdict = got.exit === want.exit && verdicts(got) === verdicts(want);
    if (sameVerdict && known.some((e) => e.case === name && e.sha256 === digest)) continue;
    lines.push(`validate/${name}: differs from expected.json (exit ${got.exit}, want ${want.exit}, sha256 ${digest})`);
  }
  return report(lines);
}

if (mode === "--list") process.exit(list());
if (mode === "--record") process.exit(record());
if (mode === "--compare") process.exit(compare(parsed.version));
console.error("usage: record-validate-goldens.mjs --list | --record");
process.exit(2);
