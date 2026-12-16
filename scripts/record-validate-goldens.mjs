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

/** Run one fixture with a command and give { exit, ...out }, or { error }. REQ-GOV-031 no stdout and bad JSON are errors. */
function runCase(name, c) {
  const r = spawnSync(c.cmd, [...c.args, "validate", "--all", "--strict", "--json", "--no-interactive"], {
    cwd: join(root, name), encoding: "utf8", env: { ...process.env, ...c.env, OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" },
  });
  if (r.error) return { error: `${name}: ${r.error.message}` };
  const stdout = r.stdout ?? "";
  const start = stdout.indexOf("{");
  if (start < 0) return { error: `${name}: no JSON on stdout\n${r.stderr ?? ""}` };
  let out;
  try {
    out = JSON.parse(stdout.slice(start));
  } catch (e) {
    return { error: `${name}: bad JSON on stdout (${e.message})` };
  }
  if (!out || !Array.isArray(out.items)) return { error: `${name}: no items in the JSON on stdout` };
  for (const item of out.items) delete item.durationMs;
  delete out.root;
  return { exit: r.status, ...out };
}

function record() {
  for (const name of cases()) {
    const got = runCase(name, { cmd: "npx", args: ["-y", PINNED], env: {} });
    if (got.error) { console.error(got.error); return 1; }
    const { exit, ...out } = got;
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
  return entries;
}

/** The (type, id, valid) set of a result, as one sorted string. */
const verdicts = (out) => JSON.stringify((out.items ?? []).map((i) => `${i.type}\u0000${i.id}\u0000${i.valid}`).sort());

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
    const got = runCase(name, c);
    if (got.error) { lines.push(`validate/${got.error.split("\n")[0]}`); continue; }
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
