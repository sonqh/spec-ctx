// Covers: REQ-CHK-017, REQ-CHK-014, SCN-CHK-017-1, SCN-CHK-017-3, SCN-CHK-014-1
import { afterEach, describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { loadGoldens, normalizeItems } from "./golden.ts";
import { validateRepo } from "../../src/validate/run.ts";

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) rmSync(dirs.pop()!, { recursive: true, force: true });
});

const GAMMA = "## ADDED Requirements\n\n### Requirement: R3 Gamma\nThe system SHALL do gamma.\n\n#### Scenario: Works\n- **WHEN** a\n- **THEN** b\n";
function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "specctx-val-"));
  dirs.push(root);
  mkdirSync(join(root, "openspec/specs"), { recursive: true });
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(dirname(join(root, "openspec/changes/chg", p)), { recursive: true });
    writeFileSync(join(root, "openspec/changes/chg", p), t);
  }
  return root;
}
const changeIssues = (root: string, strict = true): string[] => validateRepo(root, strict).find((i) => i.type === "change")!.issues.map((i) => `${i.level} ${i.message}`);

describe("change rules", () => {
  test("SCN-CHK-014-1 every fixture repo gives the golden items, strict", () => {
    const goldens = loadGoldens();
    expect(goldens.length).toBeGreaterThanOrEqual(30);
    for (const g of goldens) expect(normalizeItems(validateRepo(g.dir, true)), g.name).toEqual(normalizeItems(g.items));
  });

  test("SCN-CHK-017-1 no delta fails, and skip_specs with an empty specs folder is valid", () => {
    const none = repo({ ".openspec.yaml": "schema: spec-driven\n", "tasks.md": "## 1. W\n\n- [ ] 1.1 A\n" });
    expect(changeIssues(none)).toEqual([expect.stringMatching(/^ERROR Change must have at least one delta\. No deltas found/)]);
    const skip = repo({ ".openspec.yaml": "schema: spec-driven\nskip_specs: true\n", "tasks.md": "## 1. W\n\n- [ ] 1.1 A\n" });
    const items = validateRepo(skip, true);
    expect(items.find((i) => i.type === "change")!.valid).toBe(true);
    const conflict = repo({ ".openspec.yaml": "schema: spec-driven\nskip_specs: true\n", "specs/a/spec.md": GAMMA });
    expect(changeIssues(conflict)[0]).toMatch(/^ERROR skip_specs is set in \.openspec\.yaml but spec files exist/);
  });

  test("SCN-CHK-017-3 a repeated task number and a task file with no checkbox warn, and strict fails", () => {
    const base = { ".openspec.yaml": "schema: spec-driven\n", "specs/a/spec.md": GAMMA };
    const dup = repo({ ...base, "tasks.md": "## 1. W\n\n- [ ] 1.1 A\n- [ ] 1.1 B\n" });
    expect(changeIssues(dup)).toEqual(['WARNING Task ID "1.1" is duplicated; it was first declared on line 3.']);
    const items = validateRepo(dup, true);
    expect(items[0]!.valid).toBe(false);
    expect(validateRepo(dup, false)[0]!.valid).toBe(true);
    const bullets = repo({ ...base, "tasks.md": "## 1. W\n\n- A\n- B\n" });
    expect(changeIssues(bullets)[0]).toMatch(/^WARNING This change counts as 0 tasks/);
    const ok = repo({ ...base, "tasks.md": "## 1. W\n\n- [ ] 1.1 A\n- [x] 1.2 B\n" });
    expect(changeIssues(ok)).toEqual([]);
  });

  test("an x- metadata key is not unknown, and a made-up key warns", () => {
    const base = { "specs/a/spec.md": GAMMA, "tasks.md": "## 1. W\n\n- [ ] 1.1 A\n" };
    expect(changeIssues(repo({ ...base, ".openspec.yaml": "schema: spec-driven\nx-tracker: 5\n" }))).toEqual([]);
    expect(changeIssues(repo({ ...base, ".openspec.yaml": "schema: spec-driven\nflavour: sweet\n" }))[0]).toMatch(/^WARNING Unrecognized key name\(s\)/);
  });
});
