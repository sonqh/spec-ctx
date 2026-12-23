// Covers: REQ-SKL-005, REQ-SKL-006, REQ-IDS-006, REQ-SKL-007, REQ-IDS-008, REQ-HND-008
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { ASSETS } from "../../src/assets.generated.ts";
import { REPO } from "../helpers.ts";

const text = readFileSync(join(REPO, "skills/specctx-run/SKILL.md"), "utf8");

describe("specctx-run overrides", () => {
  test("SCN-SKL-005-1 names the overrides of openspec-propose", () => {
    for (const s of ["overrides", "openspec-propose", "openspec show", "specctx bundle", "/opsx:apply"]) expect(text, s).toContain(s);
  });

  test("SCN-SKL-005-2 the repair bullet names task reverify and the three failure cases", () => {
    const bullet = text.split("\n").find((l) => l.startsWith("- `repair`"))!;
    for (const s of ["task reverify", "regression", "obsolete", "environment", "Never weaken a Verify"]) expect(bullet, s).toContain(s);
    const gate = text.split("\n").find((l) => l.startsWith("- `gate`"))!;
    expect(gate).not.toContain("stale-evidence");
  });

  test("SCN-IDS-006-2 the plan item says a repeat call returns the same ID and names --count", () => {
    const plan = text.split("\n").find((l) => l.startsWith("- `plan`"))!;
    for (const s of ["A second call before `specctx build` returns the same ID", "specctx id new --count <n>"]) expect(plan, s).toContain(s);
  });

  test("the plan item says that id new reads the clone and needs a git fetch for another machine (094)", () => {
    const plan = text.split("\n").find((l) => l.startsWith("- `plan`"))!;
    for (const s of ["the IDs of the other worktrees and unmerged branches", "It never fetches", "`git fetch`"]) expect(plan, s).toContain(s);
  });

  test("no skill asks for a commit of the handoff (094)", () => {
    const boot = readFileSync(join(REPO, ".claude/skills/bootstrap-context/SKILL.md"), "utf8");
    expect(boot).toContain("Git ignores this file. Commit the rest of `.ctx/`");
    for (const t of [text, boot]) expect(t).not.toMatch(/commit (it|the handoff|`\.ctx\/handoff\.md`)/i);
  });

  test("SCN-SKL-007-1 the skill commits at the two stops and runs no git commit", () => {
    const plan = text.split("\n").find((l) => l.startsWith("- `plan`"))!;
    const archive = text.split("\n").find((l) => l.startsWith("- `archive`"))!;
    expect(plan).toContain("specctx commit plan <c>");
    expect(archive).toContain("specctx commit archive <c>");
    expect(text).not.toContain("git commit");
  });

  test("SCN-SKL-005-3 the packaged copy equals the file", () => {
    const packed = Buffer.from(ASSETS["skills/specctx-run/SKILL.md"]!, "base64").toString("utf8");
    expect(packed).toBe(text);
  });

  test("SCN-SKL-006-1 the block rule names --block and the scenario titles", () => {
    const rule = text.split("\n").find((l) => l.includes("--block"))!;
    expect(rule).toContain("specctx bundle <REQ> --block");
    expect(rule).toContain("MODIFIED block keeps every scenario title unchanged");
  });

  test("SCN-SKL-006-2 the skill and the drift test name the refresh command", () => {
    const cmd = "bun run build && node dist/cli.js init --skills --force";
    expect(text).toContain(cmd);
    expect(readFileSync(join(REPO, "tests/init/drift.test.ts"), "utf8")).toContain(cmd);
  });

  test("SCN-SKL-006-3 the skill warns about the Refs line and the CHANGELOG heading", () => {
    for (const s of ["Refs line", "500", "## Unreleased"]) expect(text, s).toContain(s);
  });
});
