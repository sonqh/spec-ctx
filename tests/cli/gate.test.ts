// Covers: REQ-CLI-004, REQ-CLI-020, REQ-ADOPT-008, REQ-DIST-022, SCN-DIST-002-12, SCN-CLI-004-6
import { afterEach, describe, expect, test } from "vitest";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Project, REPO } from "../helpers.ts";
import { agreeingReport } from "../gate/shim.ts";
import { git, gitRepo } from "../baseline/ratchet.test.ts";

let p: Project;
afterEach(() => {
  p?.cleanup();
  delete process.env.SPECCTX_OPENSPEC;
  delete process.env.SPECCTX_BASELINE_SUBJECT;
});

const CLI = join(REPO, "dist/cli.js");

describe("gate", () => {
  test("SCN-CLI-004-1 a clean tree prints an ok line per gate", async () => {
    p = new Project();
    const r = await p.run("gate", "--strict");
    expect(r.out).toMatch(/^check: ok \(strict\)\nbaseline: skipped \(no git repository\)\nvalidate: ok \(strict\)\nspec-length: ok\n$/);
    expect(r.code).toBe(0);
  });

  test("SCN-CLI-004-2 a dangling ref stops the gate at check", async () => {
    p = new Project();
    p.append("openspec/specs/alpha/spec.md", "\nRefs: REQ-NOPE-001\n");
    p.write("decisions/bad.md", "# Bad\n\nOne; two.\n");
    const r = await p.run("gate");
    expect(r.code).toBe(1);
    expect(r.out.startsWith("check: fail\n")).toBe(true);
    expect(r.out).toContain("dangling-ref  REQ-NOPE-001");
    expect(r.out).not.toContain("validate:");
  });

  test("a spec with no Purpose fails at validate", async () => {
    p = new Project();
    p.write("openspec/specs/gamma/spec.md", "# gamma\n\n## Requirements\n");
    const v = await p.run("gate");
    expect(v.code).toBe(1);
    expect(v.out).toContain("validate: fail");
  });

  test("SCN-CLI-004-4 the gate lints no markdown", async () => {
    p = new Project();
    for (let i = 0; i < 60; i++) p.write(`docs/f${i}.md`, "# F\n\nOne \u2014 two; three.\n");
    const r = await p.run("gate");
    expect(r.code, r.out).toBe(0);
    expect(r.err).not.toContain("note:");
  });

  test("SCN-CLI-004-5 the old key and the old flag give one note and change nothing else", async () => {
    p = new Project();
    p.write("docs/bad.md", "# Bad\n\nThe tool reads; it writes.\n");
    const plain = await p.run("gate");
    const notes = (err: string): string[] => err.split("\n").filter((l) => l.startsWith("note:"));
    const NOTE = "note: gate lints no markdown. [gate] markdown and --markdown have no effect.";
    const flag = await p.run("gate", "--markdown", "docs/*.md");
    expect([flag.code, flag.out, notes(flag.err)]).toEqual([0, plain.out, [NOTE]]);
    for (const [value, want] of [['["docs/*.md"]', [NOTE]], ['"docs/*.md"', [NOTE]], ["[]", []]] as const) {
      p.write("spec-ctx.toml", `[gate]\nmarkdown = ${value}\n`);
      const r = await p.run("gate");
      expect([r.code, r.out, notes(r.err)], value).toEqual([0, plain.out, want]);
    }
    p.write("spec-ctx.toml", '[gate]\nmarkdown = ["docs/*.md"]\n');
    expect(notes((await p.run("gate", "--markdown", "docs/*.md")).err)).toEqual([NOTE]);
    expect((await p.run("help", "gate")).out).not.toContain("--markdown");
  });

  test("SCN-CLI-004-6 SCN-DIST-002-12 [gate] openspec opts in: validate then upstream, and an empty Purpose still fails natively (082/D2)", async () => {
    p = new Project();
    // a stand-in for openspec that records that it ran and exits 0
    p.write("report.json", agreeingReport(p, false));
    p.write("fake-openspec.sh", "#!/bin/sh\necho ran > ran.txt\ncat report.json\n");
    p.write("spec-ctx.toml", '[gate]\nopenspec = "sh ./fake-openspec.sh"\n');
    const r = await p.run("gate");
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("validate: ok\nupstream: ok\n");
    expect(existsSync(p.path("ran.txt"))).toBe(true);
    // with no key the gate prints no upstream line and starts nothing
    p.write("spec-ctx.toml", "");
    rmSync(p.path("ran.txt"));
    const off = await p.run("gate");
    expect(off.code, off.out).toBe(0);
    expect(off.out).not.toContain("upstream");
    expect(existsSync(p.path("ran.txt"))).toBe(false);
    // a spec with an empty Purpose fails the plain gate at validate, and the strict gate at check. Upstream does not run.
    p.write("spec-ctx.toml", '[gate]\nopenspec = "sh ./fake-openspec.sh"\n');
    p.write("openspec/specs/gamma/spec.md", "# gamma\n\n## Purpose\n\n## Requirements\n");
    const plain = await p.run("gate");
    expect(plain.code).toBe(1);
    expect(plain.out).toContain("validate: fail\nopenspec/specs/gamma/spec.md:1  invalid-spec  spec/gamma  file: Spec must have a Purpose section");
    expect(plain.out).not.toContain("upstream");
    const strict = await p.run("gate", "--strict");
    expect(strict.code).toBe(1);
    expect(strict.out).toContain("check: fail");
    expect(strict.out).not.toContain("validate:");
    expect(strict.out).not.toContain("upstream");
    expect(existsSync(p.path("ran.txt"))).toBe(false);
  });

  test("SCN-CLI-004-8 a baselined invalid-spec finding does not fail the gate, and a second fault does", async () => {
    p = new Project();
    p.append("openspec/specs/alpha/spec.md", "\n### Requirement: REQ-AAA-003 Bare\nThe tool does it.\n\n#### Scenario: SCN-AAA-003-1 Bare\n- **WHEN** a\n- **THEN** b\n");
    expect((await p.run("build")).code).toBe(0);
    expect((await p.run("baseline", "write")).code).toBe(0);
    const ok = await p.run("gate", "--strict");
    expect(ok.code, ok.out).toBe(0);
    expect(ok.out).toContain("check: ok (strict)");
    expect(ok.out).toContain("validate: ok (strict)");
    const plain = await p.run("gate");
    expect(plain.code, plain.out).toBe(0);
    p.append("openspec/specs/alpha/spec.md", "\n### Requirement: REQ-AAA-004 Bare two two\nThe tool does it.\n\n#### Scenario: SCN-AAA-004-1 Bare\n- **WHEN** a\n- **THEN** b\n");
    const bad = await p.run("gate", "--strict");
    expect(bad.code).toBe(1);
    expect(bad.out).toContain("check: fail");
    expect(bad.out).toContain("REQ-AAA-004 Bare two");
  });

  test("SCN-CLI-004-3 the gate passes with no python3", () => {
    p = new Project();
    expect(existsSync(CLI)).toBe(true);
    const r = spawnSync(process.execPath, [CLI, "gate", "--root", p.root], {
      encoding: "utf8",
      env: { PATH: "/nonexistent", HOME: p.root },
    });
    expect(r.stdout).toMatch(/^check: ok\nbaseline: skipped \(no git repository\)\nvalidate: ok\nspec-length: ok\n$/);
    expect(r.stdout.split("\n").filter((l) => l.includes("skipped"))).toEqual(["baseline: skipped (no git repository)"]);
    expect(r.status).toBe(0);
  });
});

describe("gate baseline step", () => {
  const BASE = ["uncovered REQ-UA-001"];
  /** A repo whose merge base holds BASE and whose working file holds BASE plus one new entry. */
  function withNewEntry(): Project {
    const pr = new Project();
    gitRepo(pr, BASE);
    pr.write(".ctx/baseline.json", JSON.stringify([...BASE, "uncovered REQ-UA-002"], null, 2) + "\n");
    return pr;
  }

  test("SCN-ADOPT-008-1 a new entry fails the gate before the next step", async () => {
    p = withNewEntry();
    const r = await p.run("gate");
    expect(r.code).toBe(1);
    expect(r.out).toBe("check: ok\nbaseline: fail, 1 new entry\nuncovered REQ-UA-002\n");
    const log = JSON.parse(p.read(".ctx/gate-log.jsonl").trim().split("\n").at(-1)!);
    expect(log).toMatchObject({ ok: false, failed_step: "baseline", steps: ["check", "baseline"] });
    // a committed new entry fails too, because the merge base is the first commit
    git(p.root, "checkout", "-q", "-b", "feature");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "feat: hide debt");
    const c = await p.run("gate");
    expect(c.code).toBe(1);
    expect(c.out).toContain("baseline: fail, 1 new entry\n");
  });

  test("the detail stops at 50 lines, and an old lint line is no new entry", async () => {
    p = new Project();
    gitRepo(p, ["lint docs/a.md tells:dash 1"]);
    const many = Array.from({ length: 60 }, (_, i) => `uncovered REQ-ZZ-${String(i).padStart(3, "0")}`);
    p.write(".ctx/baseline.json", JSON.stringify(["lint docs/a.md tells:dash 2", ...many], null, 2) + "\n");
    const r = await p.run("gate");
    expect(r.code).toBe(1);
    const lines = r.out.trimEnd().split("\n");
    expect(lines[1]).toBe("baseline: fail, 60 new entries");
    expect(lines[2]).toBe("uncovered REQ-ZZ-000");
    expect(lines.at(-1)).toBe("... 10 more line(s)");
    expect(lines).toHaveLength(53);
    const j = await p.run("gate", "--json");
    expect(JSON.parse(j.out).steps[1].lines).toHaveLength(61);
  });

  test("SCN-ADOPT-008-2 a baseline: subject passes, from the commit or from the env var", async () => {
    p = withNewEntry();
    process.env.SPECCTX_BASELINE_SUBJECT = "baseline: adopt day one";
    const e = await p.run("gate");
    expect(e.code, e.out).toBe(0);
    expect(e.out).toContain("check: ok\nbaseline: ok (baseline: commit)\nvalidate: ok");
    delete process.env.SPECCTX_BASELINE_SUBJECT;
    git(p.root, "checkout", "-q", "-b", "feature");
    git(p.root, "add", "-A");
    git(p.root, "commit", "-q", "-m", "baseline: adopt day one");
    const c = await p.run("gate");
    expect(c.code, c.out).toBe(0);
    expect(c.out).toContain("baseline: ok (baseline: commit)\n");
    // the env var does not help a subject that lacks the prefix
    process.env.SPECCTX_BASELINE_SUBJECT = "feat: hide debt";
    expect((await p.run("gate")).code).toBe(1);
  });

  test("SCN-ADOPT-008-3 no merge base or no file at the merge base skips the step", async () => {
    p = new Project();
    gitRepo(p, BASE);
    p.write("spec-ctx.toml", '[gate]\nbase = "origin/nope"\n');
    const r = await p.run("gate");
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain("check: ok\nbaseline: skipped (no merge base with origin/nope)\nvalidate: ok");
    p.write("spec-ctx.toml", '[gate]\nbase = "main"\n');
    git(p.root, "rm", "-q", "--cached", ".ctx/baseline.json");
    git(p.root, "commit", "-q", "-m", "drop");
    const d = await p.run("gate");
    expect(d.code, d.out).toBe(0);
    expect(d.out).toMatch(/\nbaseline: skipped \(no \.ctx\/baseline\.json at [0-9a-f]{7}\)\n/);
  });

  test("an unchanged or smaller baseline passes with baseline: ok", async () => {
    p = new Project();
    gitRepo(p, [...BASE, "uncovered REQ-UA-002"]);
    const same = await p.run("gate");
    expect(same.code, same.out).toBe(0);
    expect(same.out).toContain("check: ok\nbaseline: ok\nvalidate: ok");
    p.write(".ctx/baseline.json", JSON.stringify(BASE) + "\n");
    expect((await p.run("gate")).out).toContain("baseline: ok\n");
  });

  test("gate.base must be a string that is not empty", async () => {
    p = new Project();
    p.write("spec-ctx.toml", "[gate]\nbase = 3\n");
    const r = await p.run("gate");
    expect(r.code).toBe(2);
    expect(r.err).toContain("gate.base must be a string that is not empty.");
  });
});

describe("gate log", () => {
  const log = (): Record<string, unknown>[] => readFileSync(p.path(".ctx/gate-log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));

  test("SCN-CLI-004-7 two gate runs append two lines with the four steps in order", async () => {
    p = new Project();
    expect((await p.run("gate")).code).toBe(0);
    expect((await p.run("gate")).code).toBe(0);
    const lines = log();
    expect(lines).toHaveLength(2);
    expect(Object.keys(lines[0]!).sort()).toEqual(["at", "duration_s", "failed_step", "ok", "steps", "strict"]);
    expect(lines[0]).toMatchObject({ ok: true, failed_step: null, steps: ["check", "baseline", "validate", "spec-length"] });
    expect(typeof lines[0]!.at).toBe("string");
    expect(typeof lines[0]!.duration_s).toBe("number");
  });

  test("SCN-CLI-020-3 the log line records whether the run was strict", async () => {
    p = new Project();
    expect((await p.run("gate")).code).toBe(0);
    expect((await p.run("gate", "--strict")).code).toBe(0);
    expect(log().map((l) => l.strict)).toEqual([false, true]);
  });

  test("a failure at check or validate names that step", async () => {
    p = new Project();
    p.write("openspec/specs/gamma/spec.md", "# gamma\n\n## Requirements\n");
    expect((await p.run("gate")).code).toBe(1);
    expect(log().at(-1)).toMatchObject({ ok: false, failed_step: "validate" });
    p.write("openspec/specs/gamma/spec.md", "# gamma\n\n## Purpose\nGamma holds a spec that the gate test needs for its second run.\n\n## Requirements\n### Requirement: REQ-GGG-001 Gamma\nThe tool SHALL do gamma.\n\n#### Scenario: SCN-GGG-001-1 Gamma\n- **WHEN** a\n- **THEN** b\n");
    p.append("openspec/specs/alpha/spec.md", "\nRefs: REQ-NOPE-001\n");
    expect((await p.run("gate")).code).toBe(1);
    expect(log().at(-1)).toMatchObject({ ok: false, failed_step: "check", steps: ["check"] });
    expect(log()).toHaveLength(2);
  });
  test("SCN-CLI-020-1 a failure at spec-length logs ok false and the step", async () => {
    p = new Project();
    const long = `The tool SHALL ${"do one more thing and ".repeat(30)}stop.`;
    p.write("openspec/changes/001-x/specs/alpha/spec.md", `## ADDED Requirements\n\n### Requirement: REQ-AAA-050 Long\n${long}\n\n#### Scenario: SCN-AAA-050-1 S\n- **WHEN** a\n- **THEN** b\n`);
    const r = await p.run("gate");
    expect([r.code, r.out.split("\n").at(-2)?.startsWith("spec-length: fail REQ-AAA-050")], r.out).toEqual([1, true]);
    expect(log().at(-1)).toMatchObject({ ok: false, failed_step: "spec-length", steps: ["check", "baseline", "validate", "spec-length"] });
  });
});
