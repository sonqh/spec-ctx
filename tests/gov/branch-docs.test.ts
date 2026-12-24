// Covers: REQ-HND-006, REQ-HND-008
// An older version reads no question file and can pass a stop, so the docs must say to upgrade everything together (094).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");

describe("the docs of a project with several branches", () => {
  test("the move of an existing project starts with the joint upgrade", () => {
    const move = read("docs/reference.md").split("### Move an existing project\n")[1]!.split("\n## ")[0]!;
    const steps = move.split("\n").filter((l) => /^\d+\. /.test(l));
    for (const s of ["each clone", "the CI", "`npx`", "can then pass an open question or a rejection"]) expect(steps[0], s).toContain(s);
    expect(steps.findIndex((l) => l.includes("specctx init"))).toBeLessThan(steps.findIndex((l) => l.includes("git rm --cached .ctx/handoff.md")));
  });

  test("the changelog entry holds the same warning before the features", () => {
    const entry = read("CHANGELOG.md").split("\n").find((l) => l.startsWith("Change 094-state-across-branches."))!;
    expect(entry.indexOf("Upgrade each clone, the CI, and a pinned version at the same time")).toBeGreaterThan(0);
    expect(entry.indexOf("Upgrade each clone")).toBeLessThan(entry.indexOf("REQ-IDS-008"));
  });

  test("no doc asks for a commit of the handoff", () => {
    for (const rel of ["docs/getting-started.md", "docs/reference.md", "CLAUDE.md"]) expect(read(rel), rel).not.toMatch(/Commit [^.\n]*`\.ctx\/handoff\.md`/);
    expect(read("docs/getting-started.md")).toContain("Keep `.ctx/handoff.md` out of git.");
  });
});
