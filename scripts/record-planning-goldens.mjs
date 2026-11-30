#!/usr/bin/env node
// REQ-CLI-017 REQ-LOOP-023 records the output of the pinned OpenSpec CLI on the fixtures under tests/fixtures/planning/.
// --list   print the cases and exit 1 when a case of design D2 is missing. It reads no network.
// --record run `new change` or `status --change chg --json` of the pinned release in a temp copy of each case and write expected.json. Only a human runs this.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PINNED = "@fission-ai/openspec@2.2.0";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "tests", "fixtures", "planning");
const mode = process.argv[2];

const REQUIRED = [
  "new-ok", "new-digit", "new-bare", "new-config-yml", "new-exists", "new-schema-custom",
  "new-bad-upper", "new-bad-space", "new-bad-underscore", "new-bad-leading", "new-bad-trailing", "new-bad-double", "new-bad-char", "new-bad-long",
  "status-none", "status-proposal", "status-proposal-specs", "status-proposal-design", "status-all-four", "status-tasks-only",
  "status-specs-text-only", "status-specs-nested", "status-specs-empty", "status-skip-specs", "status-skip-specs-bare",
  "status-no-meta", "status-schema-custom", "status-config-yml",
];

const cases = () => JSON.parse(readFileSync(join(root, "cases.json"), "utf8"));

function list() {
  const all = cases();
  const problems = [];
  for (const n of REQUIRED) if (!all[n] || !existsSync(join(root, n))) problems.push(`missing case: ${n}`);
  for (const n of Object.keys(all)) if (!REQUIRED.includes(n)) problems.push(`case not in the required list: ${n}`);
  console.log(`${Object.keys(all).length} cases`);
  for (const n of Object.keys(all)) console.log(n);
  for (const p of problems) console.error(p);
  return problems.length ? 1 : 0;
}

/** Every file and folder under dir, by relative path. A folder has null. The .gitkeep files stay out. */
function tree(dir, rel = "", out = {}) {
  for (const n of readdirSync(join(dir, rel)).sort()) {
    const r = rel ? `${rel}/${n}` : n;
    if (statSync(join(dir, r)).isDirectory()) { out[r] = null; tree(dir, r, out); }
    else if (n !== ".gitkeep") out[r] = readFileSync(join(dir, r), "utf8").replace(/created: \d{4}-\d\d-\d\d/, "created: DATE");
  }
  return out;
}

function record() {
  const all = cases();
  const home = mkdtempSync(join(tmpdir(), "plan-home-"));
  const env = { ...process.env, HOME: home, npm_config_cache: join(homedir(), ".npm"), OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" };
  for (const [name, c] of Object.entries(all)) {
    const tmp = mkdtempSync(join(tmpdir(), "plan-case-"));
    try {
      cpSync(join(root, name), tmp, { recursive: true });
      const args = c.kind === "new" ? ["new", "change", "--", c.name] : ["status", "--change", c.name, "--json"];
      const r = spawnSync("npx", ["-y", PINNED, ...args], { cwd: tmp, encoding: "utf8", env });
      const clean = (s) => s.split(tmp).join("<root>");
      const errLine = (`${r.stderr}\n${r.stdout}`.split("\n").find((l) => /Error:/.test(l)) ?? "").replace(/^.*Error:\s*/, "");
      let jsonErr = "";
      try { jsonErr = JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))).status?.[0]?.message ?? ""; } catch { /* no JSON */ }
      const out = { openspec: PINNED, kind: c.kind, name: c.name, exit: r.status, error: clean(jsonErr || errLine) };
      if (c.kind === "new") out.tree = tree(join(tmp, "openspec"));
      else if (r.status === 0) {
        const j = JSON.parse(r.stdout.slice(r.stdout.indexOf("{")));
        out.isPlanningComplete = j.isPlanningComplete;
        out.nextSteps = j.nextSteps;
        out.artifacts = j.artifacts.map((a) => ({ id: a.id, status: a.status, ...(a.missingDeps ? { missingDeps: a.missingDeps } : {}) }));
      }
      writeFileSync(join(root, name, "expected.json"), JSON.stringify(out, null, 2) + "\n");
      console.log(`${name}: exit ${r.status}`);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  rmSync(home, { recursive: true, force: true });
  return 0;
}

if (mode === "--list") process.exit(list());
if (mode === "--record") process.exit(record());
console.error("usage: record-planning-goldens.mjs --list | --record");
process.exit(2);
