#!/usr/bin/env node
// REQ-CLI-016 records the result of the pinned OpenSpec CLI `archive -y` on the fixture repos under tests/fixtures/archive/.
// --list   print the fixtures and exit 1 when a check has no failing or no passing fixture. It reads no network.
// --compare --version <v>  run upstream at that version, diff against expected.json, write nothing. SPECCTX_UPSTREAM_CMD replaces npx here only.
// --record run `archive <change> -y` of the pinned release in a copy of each fixture and write expected.json.
//          A proposal case keeps the `Proposal warnings` lines of the archive output, because `validate <change>` does not read proposal.md.
//          Only a human runs this.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseMode, report, upstreamCmd } from "./upstream-lib.mjs";

const PINNED = "@fission-ai/openspec@2.2.0";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "tests", "fixtures", "archive");
let parsed;
try {
  parsed = parseMode(process.argv.slice(2));
} catch (e) {
  console.error(`usage: record-archive-goldens.mjs --list | --record | --compare --version <v> (${e.message})`);
  process.exit(e.exitCode ?? 2);
}
const mode = `--${parsed.mode}`;
const cases = () => readdirSync(root).filter((n) => statSync(join(root, n)).isDirectory()).sort();

function list() {
  const rules = JSON.parse(readFileSync(join(root, "rules.json"), "utf8"));
  const names = new Set(cases());
  const problems = [];
  const used = new Set();
  for (const [rule, { fail = [], pass = [] }] of Object.entries(rules.checks)) {
    if (!fail.length) problems.push(`check has no failing fixture: ${rule}`);
    if (!pass.length) problems.push(`check has no passing fixture: ${rule}`);
    for (const n of [...fail, ...pass]) {
      used.add(n);
      if (!names.has(n)) problems.push(`missing fixture ${n} for check: ${rule}`);
    }
  }
  for (const n of rules.operations) {
    used.add(n);
    if (!names.has(n)) problems.push(`missing fixture ${n}`);
  }
  for (const n of names) if (!used.has(n)) problems.push(`fixture in no check: ${n}`);
  console.log(`${names.size} fixtures, ${Object.keys(rules.checks).length} checks`);
  for (const n of names) console.log(n);
  for (const p of problems) console.error(p);
  return problems.length ? 1 : 0;
}

function files(dir, base = dir) {
  const out = {};
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) Object.assign(out, files(p, base));
    else out[p.slice(base.length + 1)] = readFileSync(p, "utf8");
  }
  return out;
}

const today = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

function run(c, args, cwd, name) {
  return spawnSync(c.cmd, [...c.args, ...args], { cwd, encoding: "utf8", env: { ...process.env, ...c.env, SPECCTX_UPSTREAM_CASE: name, OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" } });
}

/** Run one fixture in a temp copy with a command and give the object that expected.json holds, without its openspec field. */
function produce(name, c, date) {
  const meta = JSON.parse(readFileSync(join(root, name, "case.json"), "utf8"));
  const tmp = mkdtempSync(join(tmpdir(), "archive-golden-"));
  try {
    cpSync(join(root, name), tmp, { recursive: true, filter: (s) => !/\/(case|expected|item-[^/]*)\.json$/.test(s) });
    const r = run(c, ["archive", meta.change, "-y"], tmp, name);
    // REQ-GOV-028 upstream prints the error mark as ✖ or ×, by terminal. The goldens hold ×.
    const scrub = (t) => t.split(tmp).join("<root>").split(date).join("DATE").replace(/\r/g, "").replace(/✖/g, "×");
    const archive = existsSync(join(tmp, "openspec", "changes", "archive")) ? readdirSync(join(tmp, "openspec", "changes", "archive")).map(scrub).sort() : [];
    const specs = files(join(tmp, "openspec", "specs"));
    return { exit: r.status, output: scrub((r.stdout + r.stderr).trim()), archive, active: existsSync(join(tmp, "openspec", "changes", meta.change)), specs };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function record() {
  const date = today();
  for (const name of cases()) {
    const got = produce(name, { cmd: "npx", args: ["-y", PINNED], env: {} }, date);
    writeFileSync(join(root, name, "expected.json"), JSON.stringify({ openspec: PINNED, ...got }, null, 2) + "\n");
    console.log(`${name}: exit ${got.exit}`);
  }
  return 0;
}

// REQ-GOV-022 compare mode: run upstream at one version, diff against expected.json, write nothing.
function compare(version) {
  const c = upstreamCmd(version);
  const date = today();
  const lines = [];
  for (const name of cases()) {
    const got = produce(name, c, date);
    const { openspec, ...want } = JSON.parse(readFileSync(join(root, name, "expected.json"), "utf8"));
    const keys = ["exit", "output", "archive", "active", "specs"].filter((k) => JSON.stringify(got[k]) !== JSON.stringify(want[k]));
    if (keys.length) lines.push(`archive/${name}: differs in ${keys.join(", ")}`);
  }
  return report(lines);
}

if (mode === "--list") process.exit(list());
if (mode === "--record") process.exit(record());
if (mode === "--compare") process.exit(compare(parsed.version));
console.error("usage: record-archive-goldens.mjs --list | --record");
process.exit(2);
