// Covers: REQ-GOV-001, REQ-GOV-003, REQ-DIST-003, REQ-DIST-007, REQ-QRY-020
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Project, REPO } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

describe("spec governance", () => {
  /** A copy of this repository in a temp project, for check --strict. */
  function evidenceFiles(): string[] {
    const dir = join(REPO, ".ctx/evidence");
    const out = new Set<string>();
    if (!existsSync(dir)) return [];
    for (const c of readdirSync(dir)) {
      if (!statSync(join(dir, c)).isDirectory()) continue;
      for (const n of readdirSync(join(dir, c))) {
        if (!n.endsWith(".json")) continue;
        const files = (JSON.parse(readFileSync(join(dir, c, n), "utf8")) as { files?: Record<string, string> }).files ?? {};
        for (const f of Object.keys(files)) if (existsSync(join(REPO, f))) out.add(f);
      }
    }
    return [...out].sort();
  }

  function copyRepo(): Project {
    const pr = new Project(null);
    // files that evidence names (docs, CHANGELOG.md, and README.md, which task 4.1 names) must exist, or their digests read as stale
    for (const d of ["openspec", "decisions", "src", "docs", "spec-ctx.toml", "CHANGELOG.md", "README.md"]) cpSync(join(REPO, d), pr.path(d), { recursive: true });
    if (existsSync(join(REPO, ".ctx/evidence"))) cpSync(join(REPO, ".ctx/evidence"), pr.path(".ctx/evidence"), { recursive: true });
    cpSync(join(REPO, "tests"), pr.path("tests"), { recursive: true, filter: (s) => !s.includes("/tests/fixtures") });
    // any other file that evidence names, such as a help golden or package.json, must exist too, or its digest reads as stale (069)
    for (const f of evidenceFiles()) {
      if (existsSync(pr.path(f))) continue;
      mkdirSync(dirname(pr.path(f)), { recursive: true });
      cpSync(join(REPO, f), pr.path(f));
    }
    return pr;
  }

  test("SCN-GOV-001-1 a copy of this repository passes check --strict", async () => {
    p = copyRepo();
    await p.build();
    const r = await p.run("check", "--strict");
    // warning lines for manual and stale evidence are no findings (REQ-CHK-003, ADR-015)
    // REQ-CHK-004 a manual-evidence warning is advisory. No hard finding may stay.
    // 055/D1 a deferred: notice of an active change (REQ-CHK-010) is advisory too.
    const rest = r.out.split("\n").filter((l) => !l.startsWith("deferred: "));
    expect(rest.filter((l) => l.includes("  ") && !l.startsWith("manual-evidence  ") && !l.startsWith("stale-evidence  ")), r.out).toEqual([]);
    expect(rest.join("\n")).toMatch(/^0 findings\n$|\(0 hard, \d+ advisory\)/);
    expect(r.code).toBe(0);
  });

  test("SCN-GOV-001-2 check --strict passes with an active change that holds an open task (055/D2)", async () => {
    p = copyRepo();
    // the scenario ID is built from two strings, so the scanner does not count it as tested and the change keeps a gap
    const untested = "SCN-GOV-001-" + "99";
    p.write("openspec/changes/zz-open/proposal.md", "# Proposal\n\n## Why\n\nA test change.\n\n## What changes\n\n- One open task.\n");
    p.write("openspec/changes/zz-open/tasks.md", "# Tasks\n\n## 1. Open\n\n- [ ] 1.1 Do the open work. [REQ-GOV-001] Verify: `bun test tests/gov/governance.test.ts`\n");
    p.write(
      "openspec/changes/zz-open/specs/spec-governance/spec.md",
      "## MODIFIED Requirements\n\n### Requirement: REQ-GOV-001 ID on every artifact\nEvery requirement SHALL carry an ID.\n\nRefs: ADR-002\n\n" +
        // a MODIFIED block keeps every scenario of its main requirement, or the native validator fails it (073)
        "#### Scenario: SCN-GOV-001-1 Check passes\n- **WHEN** a test runs\n- **THEN** it passes\n\n#### Scenario: SCN-GOV-001-2 Check passes with an open change\n- **WHEN** a test runs\n- **THEN** it passes\n\n" +
        `#### Scenario: ${untested} Open\n- **WHEN** a test runs\n- **THEN** it passes\n`,
    );
    await p.build();
    const r = await p.run("check", "--strict");
    const lines = r.out.split("\n");
    expect(lines.some((l) => l.startsWith("deferred: zz-open  ")), r.out).toBe(true);
    // 055/D1 a deferred: notice (REQ-CHK-010) is advisory, not a finding
    const rest = lines.filter((l) => !l.startsWith("deferred: "));
    expect(rest.filter((l) => l.includes("  ") && !l.startsWith("manual-evidence  ") && !l.startsWith("stale-evidence  ")), r.out).toEqual([]);
    expect(rest.join("\n")).toMatch(/^0 findings\n$|\(0 hard, \d+ advisory\)/);
    expect(r.code, r.out).toBe(0);
  });

  test("SCN-GOV-003-1 a markdown file with a semicolon fails the lint that CI runs", () => {
    p = new Project(null);
    p.write("openspec/bad.md", "# Bad\n\nThe tool reads the file; it writes the index.\n");
    const r = spawnSync(process.execPath, [join(REPO, "dist/cli.js"), "lint", "ste", "--baseline", "0", "--disable", "synonym-rotation", p.path("openspec/bad.md")]);
    expect(r.status).toBe(1);
    const ci = readFileSync(join(REPO, ".github/workflows/ci.yml"), "utf8");
    const specs = ci.slice(ci.indexOf("\n  specs:\n"), ci.indexOf("\n  code:\n"));
    // specctx gate runs check, both linters, and openspec validate (REQ-CLI-004)
    expect(specs).toContain("node dist/cli.js gate --strict --markdown");
    for (const g of ["openspec/**/*.md", "decisions/*.md", "docs/**/*.md", "skills/**/*.md", "schemas/**/*.md", "*.md"]) expect(specs).toContain(g);
    const hook = readFileSync(join(REPO, ".githooks/pre-commit"), "utf8");
    for (const s of ["check --strict", "lint tells --baseline 0", "lint ste --baseline 0 --disable synonym-rotation"]) expect(hook).toContain(s);
    expect(hook).not.toContain("python3");
    // the gate lints through src/lint/counts.ts since 016
    expect(readFileSync(join(REPO, "src/cli/gate.ts"), "utf8")).toContain("lintCounts");
    expect(readFileSync(join(REPO, "src/lint/counts.ts"), "utf8")).toContain("lintTells");
  });

  test("SCN-GOV-003-2 the pre-commit hook accepts a commit with only a proposal, and starts no OpenSpec CLI", () => {
    p = new Project();
    p.write("openspec/changes/002-ids/.openspec.yaml", "schema: spec-driven\ncreated: 2026-12-25\n");
    p.write("openspec/changes/002-ids/proposal.md", "## Why\n\nA test change.\n");
    symlinkSync(join(REPO, "dist"), p.path("dist"));
    const bin = join(dirname(p.root), "bin");
    mkdirSync(bin);
    for (const name of ["npx", "openspec"]) {
      writeFileSync(join(bin, name), "#!/bin/sh\necho called >&2\nexit 1\n");
      chmodSync(join(bin, name), 0o755);
    }
    execFileSync("git", ["init", "-q"], { cwd: p.root });
    execFileSync("git", ["add", "openspec"], { cwd: p.root });
    const r = spawnSync("bash", [join(REPO, ".githooks/pre-commit")], { cwd: p.root, encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } });
    expect(r.stdout + r.stderr).not.toContain("called");
    expect(r.status, r.stdout + r.stderr).toBe(0);
  });

  test("SCN-DIST-003-1 the parity harness is green", () => {
    if (!existsSync(join(REPO, "dist/cli.js"))) execFileSync("bun", ["run", "build"], { cwd: REPO });
    const r = spawnSync("bash", [join(REPO, "tests/parity/run.sh")], { encoding: "utf8" });
    expect(r.stdout).toContain("parity: 7 commands identical");
    expect(r.status).toBe(0);
  }, 60000);

  test("REQ-QRY-020 the bundle golden holds marker cards and no trailer, because every card fits", () => {
    const out = readFileSync(join(REPO, "tests/fixtures/parity-golden/bundle.out"), "utf8").split("\n");
    expect(out.some((l) => l.startsWith("-- ") && l.endsWith(" | body omitted"))).toBe(true);
    expect(out.some((l) => l.startsWith("truncated: "))).toBe(false);
  });

  test("SCN-DIST-003-2 the harness catches drift and names the command", () => {
    if (!existsSync(join(REPO, "dist/cli.js"))) execFileSync("bun", ["run", "build"], { cwd: REPO });
    p = new Project(null);
    cpSync(join(REPO, "tests/fixtures/parity-golden"), p.path("golden"), { recursive: true });
    // a bundle in another order is what a changed engine would print
    const lines = readFileSync(p.path("golden/bundle.out"), "utf8").split("\n");
    writeFileSync(p.path("golden/bundle.out"), [...lines.slice(1), lines[0]].join("\n"));
    const r = spawnSync("bash", [join(REPO, "tests/parity/run.sh")], { encoding: "utf8", env: { ...process.env, SPECCTX_GOLDEN: p.path("golden") } });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("(bundle)");
    expect(r.stdout).not.toContain("(status)");
  }, 60000);

  test("SCN-DIST-007-1 no ctx.py left in the listed paths", () => {
    const r = spawnSync("grep", ["-rl", "ctx" + ".py", "src", "tests/parity/run.sh", "scripts", "skills", "schemas", ".githooks", ".github", "CLAUDE.md", "README.md", "DELEGATION.md"], { cwd: REPO, encoding: "utf8" });
    expect(r.stdout).toBe("");
    expect(existsSync(join(REPO, "tools/ctx"))).toBe(false);
  });
});
