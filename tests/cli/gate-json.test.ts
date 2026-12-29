// Covers: REQ-CLI-021, SCN-CLI-021-1, SCN-CLI-021-2
import { afterEach, describe, expect, test } from "vitest";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const log = (): Record<string, unknown> => JSON.parse(p.read(".ctx/gate-log.jsonl").trim().split("\n").at(-1)!);

describe("gate --json", () => {
  test("SCN-CLI-021-1 a clean project", async () => {
    p = new Project();
    const r = await p.run("gate", "--strict", "--json");
    expect(r.code, r.out).toBe(0);
    expect(JSON.parse(r.out)).toEqual({
      failed_step: null,
      ok: true,
      steps: [
        { name: "check", state: "ok", lines: ["check: ok (strict)"] },
        { name: "baseline", state: "skipped", lines: ["baseline: skipped (no git repository)"] },
        { name: "validate", state: "ok", lines: ["validate: ok (strict)"] },
        { name: "spec-length", state: "ok", lines: ["spec-length: ok"] },
      ],
      strict: true,
    });
    expect(log()).toMatchObject({ ok: true, failed_step: null, strict: true });
  });

  test("SCN-CLI-021-2 a failed step is the last one, and its lines name the finding", async () => {
    p = new Project();
    p.append("openspec/specs/alpha/spec.md", "\nRefs: REQ-NOPE-001\n");
    const text = await p.run("gate");
    const r = await p.run("gate", "--json");
    expect([text.code, r.code]).toEqual([1, 1]);
    const j = JSON.parse(r.out);
    expect(j).toMatchObject({ failed_step: "check", ok: false, strict: false });
    expect(j.steps).toEqual([{ name: "check", state: "fail", lines: text.out.trimEnd().split("\n") }]);
    expect(j.steps[0].lines.join("\n")).toContain("dangling-ref  REQ-NOPE-001");
    expect(log()).toMatchObject({ ok: false, failed_step: "check" });
  });

  test("a step after check can fail", async () => {
    p = new Project();
    p.write("openspec/specs/gamma/spec.md", "# gamma\n\n## Requirements\n");
    const j = JSON.parse((await p.run("gate", "--json")).out);
    expect(j.failed_step).toBe("validate");
    expect(j.steps.map((s: { name: string; state: string }) => [s.name, s.state])).toEqual([["check", "ok"], ["baseline", "skipped"], ["validate", "fail"]]);
  });
});
