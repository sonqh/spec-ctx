#!/usr/bin/env node
// REQ-CHK-014 records the output of the pinned OpenSpec CLI on the fixture repos under tests/fixtures/validate/.
// --list   print the fixtures and exit 1 when a rule has no failing or no passing fixture. It reads no network.
// --record run `validate --all --strict --json` of the pinned release in each fixture and write expected.json. Only a human runs this.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PINNED = "@fission-ai/openspec@2.2.0";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "tests", "fixtures", "validate");
const mode = process.argv[2];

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

function record() {
  for (const name of cases()) {
    const r = spawnSync("npx", ["-y", PINNED, "validate", "--all", "--strict", "--json", "--no-interactive"], {
      cwd: join(root, name), encoding: "utf8", env: { ...process.env, OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" },
    });
    const start = r.stdout.indexOf("{");
    if (start < 0) { console.error(`${name}: no JSON on stdout\n${r.stderr}`); return 1; }
    const out = JSON.parse(r.stdout.slice(start));
    for (const item of out.items) delete item.durationMs;
    delete out.root;
    writeFileSync(join(root, name, "expected.json"), JSON.stringify({ openspec: PINNED, exit: r.status, ...out }, null, 2) + "\n");
    console.log(`${name}: exit ${r.status}`);
  }
  return 0;
}

if (mode === "--list") process.exit(list());
if (mode === "--record") process.exit(record());
console.error("usage: record-validate-goldens.mjs --list | --record");
process.exit(2);
