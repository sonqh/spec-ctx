// Covers: REQ-LOOP-023, REQ-LOOP-024, SCN-LOOP-023-1, SCN-LOOP-023-2, SCN-LOOP-024-1
import { describe, expect, test } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { planningState, stepText } from "../../src/planning/state.ts";
import { loadPlanGoldens } from "./golden.ts";

const goldens = loadPlanGoldens("status");

describe("the native planning state equals status --json of OpenSpec 2.2.0", () => {
  test("every status case has a golden", () => {
    expect(goldens.length).toBeGreaterThanOrEqual(14);
  });

  for (const g of goldens) {
    test(`${g.name}`, () => {
      const r = planningState(g.dir, g.change);
      if (g.exit !== 0) {
        // OpenSpec refuses a schema that it does not know. The native state says unsupported and names the schema.
        expect(r.ok).toBe(false);
        if (!r.ok) expect(r.schema).toBe("custom");
        return;
      }
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.complete).toBe(g.isPlanningComplete);
      expect(r.artifacts).toEqual(g.artifacts);
      // SCN-LOOP-024-1 the first ready artifact is the one that nextSteps[0] names
      // OpenSpec names "apply" when all four artifacts exist. The native next is null then.
      const named = /instructions (\w+) --change/.exec(g.nextSteps?.[0] ?? "")?.[1] ?? null;
      expect(r.next?.id ?? null).toBe(named === "apply" ? null : named);
    });
  }

  test("SCN-LOOP-023-2 a broken link under specs/ is skipped and does not crash", () => {
    const root = mkdtempSync(join(tmpdir(), "specctx-link-"));
    try {
      const c = join(root, "openspec/changes/chg");
      mkdirSync(join(c, "specs/a"), { recursive: true });
      writeFileSync(join(c, "proposal.md"), "## Why\n");
      symlinkSync(join(root, "nowhere.md"), join(c, "specs/a/spec.md"));
      const r = planningState(root, "chg");
      expect(r.ok && r.artifacts.find((a) => a.id === "specs")?.status).toBe("ready");
      writeFileSync(join(c, "specs/a/other.md"), "x\n");
      const r2 = planningState(root, "chg");
      expect(r2.ok && r2.artifacts.find((a) => a.id === "specs")?.status).toBe("done");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("SCN-LOOP-024-1 the step text names the path, the change, and the artifact", () => {
    expect(stepText("c1", { id: "specs", path: "specs/<capability>/spec.md" })).toBe(
      "Write specs/<capability>/spec.md of c1, the specs artifact. See the plan action of specctx-run.",
    );
    const r = planningState(goldens.find((g) => g.name === "status-none")!.dir, "chg");
    expect(r.ok && r.next).toEqual({ id: "proposal", path: "proposal.md" });
  });
});
