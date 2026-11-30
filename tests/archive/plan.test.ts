// Covers: REQ-CLI-015, REQ-CLI-013, SCN-CLI-015-1, SCN-CLI-015-2, SCN-CLI-015-3, SCN-CLI-015-5, SCN-CLI-013-2, SCN-CLI-013-3
import { describe, expect, test } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ArchiveRefusal, localDate, planArchive } from "../../src/archive/plan.ts";
import { loadGoldens, loadRules } from "./golden.ts";

const goldens = loadGoldens();
const rules = loadRules();
const get = (name: string) => goldens.find((g) => g.name === name)!;
const attempt = (name: string, yes = true) => {
  const g = get(name);
  try {
    return { plan: planArchive(g.dir, g.change, { yes }), refusal: null as ArchiveRefusal | null, g };
  } catch (e) {
    if (e instanceof ArchiveRefusal) return { plan: null, refusal: e, g };
    throw e;
  }
};

/** Every path and size under a folder, to show that a refusal changed nothing. */
function snapshot(dir: string, base = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? snapshot(p, base) : [`${p.slice(base.length)}:${statSync(p).size}`];
  }).sort();
}

describe("archive plan", () => {
  test("every refusal of OpenSpec 2.2.0 is a refusal here, with its first cause in the message", () => {
    const failing = Object.values(rules.checks).flatMap((c) => c.fail).filter((n) => get(n).kind === "archive" && get(n).exit === 1);
    expect(failing.length).toBeGreaterThanOrEqual(11);
    for (const name of new Set(failing)) {
      const { refusal, g } = attempt(name);
      expect(refusal, name).not.toBeNull();
      expect(g.output, `${name}: ${refusal!.detail}`).toContain(refusal!.detail);
    }
  });

  test("SCN-CLI-015-2 section conflicts and a missing target refuse", () => {
    expect(attempt("bad-modified-and-removed").refusal!.message).toContain('Requirement present in both MODIFIED and REMOVED: "Alpha"');
    expect(attempt("bad-modified-no-spec").refusal!.message).toContain("target spec does not exist");
    expect(attempt("bad-renamed-no-spec").refusal!.message).toContain("MODIFIED and RENAMED operations require an existing spec");
  });

  test("SCN-CLI-015-3 no delta refuses and skip_specs archives with no spec", () => {
    const r = attempt("bad-no-deltas").refusal!;
    expect(r.message).toContain("Change must have at least one delta");
    expect(rules.deviations["bad-no-deltas"]).toBeTruthy();
    const ok = attempt("ok-skip-specs");
    expect(ok.refusal).toBeNull();
    expect(ok.plan!.specs).toEqual([]);
  });

  test("SCN-CLI-015-5 an emptied spec and a malformed target refuse", () => {
    expect(attempt("bad-emptied").refusal!.message).toContain("Spec must have at least one requirement");
    const m = attempt("bad-main-malformed").refusal!;
    expect(m.message).toContain("cap: target spec is structurally invalid and cannot be updated until fixed:");
    expect(m.message).toContain("duplicates the requirement declared on line");
  });

  test("SCN-CLI-013-2 an open task refuses without -y and warns with it", () => {
    const no = attempt("ok-open-task", false).refusal!;
    expect(no.message).toContain("1 incomplete task(s) found");
    const yes = attempt("ok-open-task", true);
    expect(yes.refusal).toBeNull();
    expect(yes.plan!.warnings.join("\n")).toContain("1 incomplete task(s) found");
    expect(yes.g.output).toContain("1 incomplete task(s) found");
  });

  test("SCN-CLI-013-2 the open task count follows the forms of OpenSpec 2.2.0", () => {
    const no = attempt("ok-open-task-forms", false).refusal!;
    expect(no.message).toContain("3 incomplete task(s) found");
    const yes = attempt("ok-open-task-forms", true);
    expect(yes.plan!.openTasks).toBe(3);
    expect(yes.g.output).toContain("3 incomplete task(s) found");
  });

  test("SCN-CLI-013-3 the open task check runs before the archive folder check and the merge", () => {
    const g = get("ok-open-task");
    const tmp = mkdtempSync(join(tmpdir(), "plan-order-"));
    try {
      cpSync(g.dir, tmp, { recursive: true, filter: (s) => !/(expected|case)\.json$/.test(s) });
      mkdirSync(join(tmp, "openspec/changes/archive", `${localDate(new Date())}-chg`), { recursive: true });
      writeFileSync(join(tmp, "openspec/specs/cap/spec.md"), "no heading here\n");
      const err = (() => { try { planArchive(tmp, "chg", { yes: false }); } catch (e) { return e as ArchiveRefusal; } return null; })()!;
      expect(err.message).toContain("incomplete task(s) found");
      const err2 = (() => { try { planArchive(tmp, "chg", { yes: true }); } catch (e) { return e as ArchiveRefusal; } return null; })()!;
      expect(err2.message).toContain("already exists");
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("SCN-CLI-013-3 an archive folder that exists refuses and names the folder", () => {
    const r = attempt("bad-dest-exists").refusal!;
    expect(r.message).toBe("Archive '2026-01-01-chg' already exists.");
  });

  test("a passing fixture plans the specs and the folder name of OpenSpec 2.2.0", () => {
    const today = new Date();
    for (const name of rules.operations) {
      const { plan, g } = attempt(name);
      expect(plan, name).not.toBeNull();
      expect(plan!.archiveName, name).toBe(g.archive.find((a) => a.endsWith(g.change))!.replace("DATE", localDate(today)));
      for (const s of plan!.specs) expect(s.rebuilt, `${name} ${s.cap}`).toBe(g.specs[`${s.cap}/spec.md`]);
    }
  });

  test("the proposal rules warn and never refuse", () => {
    for (const name of ["proposal-why-short", "proposal-why-long", "proposal-what-empty", "proposal-no-why"]) {
      const { plan, g } = attempt(name);
      expect(plan, name).not.toBeNull();
      const w = plan!.warnings.filter((x) => x.startsWith("proposal.md: "));
      expect(w.length, name).toBe(1);
      expect(g.output, name).toContain(w[0]!.slice("proposal.md: ".length));
    }
    expect(attempt("proposal-ok").plan!.warnings.filter((x) => x.startsWith("proposal.md"))).toEqual([]);
  });

  test("SCN-CLI-015-1 a refusal in the second delta changes no file", () => {
    const tmp = mkdtempSync(join(tmpdir(), "plan-test-"));
    try {
      cpSync(get("ok-two-caps").dir, tmp, { recursive: true, filter: (s) => !/(expected|case)\.json$/.test(s) });
      writeFileSync(join(tmp, "openspec/changes/chg/specs/other/spec.md"), "## RENAMED Requirements\n\n- FROM: `### Requirement: Beta`\n");
      const before = snapshot(tmp);
      let refusal: ArchiveRefusal | null = null;
      try {
        planArchive(tmp, "chg", { yes: true });
      } catch (e) {
        refusal = e as ArchiveRefusal;
      }
      expect(refusal).toBeInstanceOf(ArchiveRefusal);
      expect(refusal!.message).toContain("has no matching TO");
      expect(snapshot(tmp)).toEqual(before);
      expect(existsSync(join(tmp, "openspec/changes/archive"))).toBe(false);
      mkdirSync(join(tmp, "x"), { recursive: true });
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("an unknown change names the active ones", () => {
    const g = get("ok-added");
    expect(() => planArchive(g.dir, "nope", { yes: true })).toThrow("Change 'nope' not found. Available changes: chg");
    expect(() => planArchive(g.dir, "../x", { yes: true })).toThrow(ArchiveRefusal);
    expect(readFileSync(join(g.dir, "case.json"), "utf8")).toContain("chg");
  });
});
