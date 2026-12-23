#!/usr/bin/env node
// REQ-GOV-023 contract items C1, C5, and C7 at run time. It runs the writers of spec-ctx in temp dirs,
// then asks upstream at one version to validate what they wrote. It writes only under the temp dirs.
//   node scripts/upstream-check.mjs --version <v>
// SPECCTX_UPSTREAM_CMD replaces the npx call. Exit 0 when upstream accepts every tree, 1 when it rejects one, 2 on a usage error.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { upstreamCmd } from "./upstream-lib.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(repo, "dist", "cli.js");
// ctx-repo archives a new capability. Upstream writes a short placeholder Purpose for it and strict fails on that, in spec-ctx and in upstream alike. So ctx-repo does not archive.
// kinds-contract declares a kind. Its change links a requirement to a definition in docs/ (091/D5).
const FIXTURES = [{ name: "no-id-repo", archive: true }, { name: "ctx-repo", archive: false }, { name: "kinds-contract", archive: true }];
const TEMPLATES = ["proposal.md", "spec.md", "design.md", "tasks.md"];

const at = process.argv.indexOf("--version");
const version = at >= 0 ? process.argv[at + 1] : undefined;
if (!version || version.startsWith("--")) {
  console.error("usage: upstream-check.mjs --version <v>");
  process.exit(2);
}

const up = upstreamCmd(version);
const failures = [];

/** Run the spec-ctx CLI of this checkout. A failure of a writer is a failure of the check. */
function specctx(args, label) {
  const env = { ...process.env, SPECCTX_JOURNAL: "0", NO_COLOR: "1" };
  delete env.SPECCTX_RERUN;
  const r = spawnSync("node", [CLI, ...args], { encoding: "utf8", env });
  if (r.status !== 0) failures.push(`${label}: specctx ${args[0]} exited ${r.status}: ${(r.stdout + r.stderr).trim().split("\n")[0]}`);
  return r.status === 0;
}

/** Run upstream in a dir. Record each output line of a failure under the label. */
function ask(cwd, args, label) {
  const r = spawnSync(up.cmd, [...up.args, ...args], { cwd, encoding: "utf8", env: { ...process.env, ...up.env, OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" } });
  if (r.status !== 0) {
    const lines = (r.stdout + r.stderr).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12);
    failures.push(`${label}: upstream rejected (exit ${r.status})`, ...lines.map((l) => `  ${l}`));
  }
}

const validateAll = (dir, label) => ask(dir, ["validate", "--all", "--strict", "--no-interactive"], label);

/** Replace each placeholder of a template. Throws when one is missing, so a changed template shows. */
function fill(text, pairs) {
  let out = text;
  for (const [from, to] of pairs) {
    if (typeof from === "string" ? !out.includes(from) : !from.test(out)) throw new Error(`template has no ${String(from)}`);
    out = out.replace(from, to);
  }
  return out.replace(/<!--[\s\S]*?-->/g, "").replace(/ +\n/g, "\n");
}

const FILL = {
  "proposal.md": [[/<!-- Explain the motivation[^]*?-->/, "A sample change for the upstream contract."], [/<!-- Describe what will change[^]*?-->/, "Add one sample capability."], [/- `<capability-path>`: <brief description of what this capability covers>/, "- `tpl`: a sample capability"], [/- `<existing-capability-path>`: <what requirement is changing>\n/, ""]],
  "spec.md": [[/<!-- New capability only[^]*?-->/, "This sample capability exists to check the templates of spec-ctx."], [/REQ-<CAP>-NNN <!-- requirement name -->/, "REQ-TPL-001 Sample requirement"], [/<!-- Requirement text\.[^]*?-->/, "The system SHALL keep the template valid."], [/Refs: <!-- related IDs[^]*?-->/, "Refs: ADR-001"], [/SCN-<CAP>-NNN-1 <!-- scenario name[^]*?-->/, "SCN-TPL-001-1 Sample scenario"], ["<!-- condition -->", "a user reads it"], ["<!-- expected outcome -->", "it is valid"]],
  "design.md": [[/<!-- The current state[^]*?-->/, "The sample has no constraint."], [/\*\*Goals:\*\*\n<!-- What this design gives -->/, "**Goals:**\n- Keep the template valid."], [/\*\*Non-Goals:\*\*\n<!-- What stays out of scope -->/, "**Non-Goals:**\n- Nothing else."], [/- <!-- The decision, the alternative, and why\. --> Refs: <!-- REQ-<CAP>-NNN, ADR-NNN -->/, "- Keep it plain. Refs: REQ-TPL-001"]],
  "tasks.md": [[/## 2\. <!-- Task group name -->\n\nAfter: 1\n\n- \[ \] 2\.1[^\n]*\n/, ""], [/## 1\. <!-- Task group name -->/, "## 1. Sample"], [/- \[ \] 1\.1 <!-- Task description -->/, "- [ ] 1.1 Do the sample."], [/- \[ \] 1\.2[^\n]*\n/, ""], [/\[REQ-<CAP>-NNN\] Verify: `<!-- command -->`/, "[REQ-TPL-001] Verify: `true`"]],
};

function main() {
  const root = mkdtempSync(join(tmpdir(), "upstream-check-"));
  try {
    // C1 and C5: adopt, then archive, on fixture repos
    for (const { name, archive } of FIXTURES) {
      const dir = join(root, name);
      cpSync(join(repo, "tests", "fixtures", name), dir, { recursive: true });
      if (!specctx(["adopt", "--root", dir], `adopt ${name}`)) continue;
      validateAll(dir, `adopt ${name}`);
      if (!archive) continue;
      const changes = join(dir, "openspec", "changes");
      for (const c of readdirSync(changes).filter((n) => n !== "archive")) {
        if (specctx(["archive", c, "-y", "--root", dir], `archive ${name}/${c}`)) validateAll(dir, `archive ${name}/${c}`);
      }
    }
    // C5: new change gives a tree with no delta. Upstream reports CHANGE_NO_DELTAS on validate, so only status reads it.
    const fresh = join(root, "fresh");
    mkdirSync(join(fresh, "openspec", "specs"), { recursive: true });
    if (specctx(["new", "change", "chg", "--root", fresh], "new change")) ask(fresh, ["status", "--change", "chg", "--json"], "new change chg");
    // C5 and C7: init writes the templates. Fill them into one change folder and validate that folder.
    const tpl = join(root, "templates");
    mkdirSync(join(tpl, "openspec", "specs"), { recursive: true });
    if (specctx(["init", "--all", "--root", tpl], "init")) {
      const src = join(tpl, "openspec", "templates", "spec-driven-ids");
      const change = join(tpl, "openspec", "changes", "tpl");
      mkdirSync(join(change, "specs", "tpl"), { recursive: true });
      writeFileSync(join(change, ".openspec.yaml"), "schema: spec-driven\n");
      for (const f of TEMPLATES) {
        if (!existsSync(join(src, f))) { failures.push(`init templates: ${f} is missing`); continue; }
        const out = f === "spec.md" ? join(change, "specs", "tpl", "spec.md") : join(change, f);
        try { writeFileSync(out, fill(readFileSync(join(src, f), "utf8"), FILL[f])); } catch (e) { failures.push(`init templates: ${f}: ${e.message}`); }
      }
      ask(tpl, ["validate", "tpl", "--type", "change", "--strict", "--no-interactive"], "init templates");
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  for (const l of failures) console.log(l);
  console.log(failures.length ? "upstream-check: fail" : `upstream-check: ok at ${version}`);
  return failures.length ? 1 : 0;
}

process.exit(main());
