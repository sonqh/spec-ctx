#!/usr/bin/env node
// REQ-CHK-014 records the output of the pinned OpenSpec CLI on the fixture repos under tests/fixtures/validate/.
// --list   print the fixtures and exit 1 when a rule has no failing or no passing fixture. It reads no network.
// --compare --version <v>  run upstream at that version, diff against expected.json, write nothing. SPECCTX_UPSTREAM_CMD replaces npx here only.
// --record run `validate --all --strict --json` of the pinned release in each fixture and write expected.json. Only a human runs this.
import { spawnSync } from "node:child_process";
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

/** Run one fixture with a command and give { exit, ...out }, or { error }. */
function runCase(name, c) {
  const r = spawnSync(c.cmd, [...c.args, "validate", "--all", "--strict", "--json", "--no-interactive"], {
    cwd: join(root, name), encoding: "utf8", env: { ...process.env, ...c.env, OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" },
  });
  const start = r.stdout.indexOf("{");
  if (start < 0) return { error: `${name}: no JSON on stdout\n${r.stderr}` };
  const out = JSON.parse(r.stdout.slice(start));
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

// REQ-GOV-022 compare mode: run upstream at one version, diff against expected.json, write nothing.
function compare(version) {
  const c = upstreamCmd(version);
  const lines = [];
  for (const name of cases()) {
    const got = runCase(name, c);
    if (got.error) { lines.push(`${name}: ${got.error.split("\n")[0]}`); continue; }
    const { openspec, ...want } = JSON.parse(readFileSync(join(root, name, "expected.json"), "utf8"));
    if (JSON.stringify(got) !== JSON.stringify(want)) lines.push(`validate/${name}: differs from expected.json (exit ${got.exit}, want ${want.exit})`);
  }
  return report(lines);
}

if (mode === "--list") process.exit(list());
if (mode === "--record") process.exit(record());
if (mode === "--compare") process.exit(compare(parsed.version));
console.error("usage: record-validate-goldens.mjs --list | --record");
process.exit(2);
