// Covers: REQ-GOV-014, REQ-ADOPT-006
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const readme = readFileSync(join(REPO, "README.md"), "utf8");
const reference = readFileSync(join(REPO, "docs/reference.md"), "utf8");
const HEAD = "### Existing OpenSpec project";

/** The first bash block after a line, as its command lines. */
function bashAfter(text: string, at: number): string[] {
  const lines = text.split("\n");
  const open = lines.findIndex((l, i) => i > at && l.startsWith("```bash"));
  const close = lines.findIndex((l, i) => i > open && l.startsWith("```"));
  return lines.slice(open + 1, close).map((l) => l.replace(/\s+#.*$/, "").trim()).filter(Boolean);
}

/** The `## ` lines of a list of lines, outside fenced blocks. */
function headingsOutsideFences(lines: string[]): string[] {
  let fenced = false;
  const out: string[] = [];
  for (const l of lines) {
    if (l.startsWith("```")) fenced = !fenced;
    else if (!fenced && l.startsWith("## ")) out.push(l);
  }
  return out;
}

describe("REQ-GOV-014 README block for an own repo", () => {
  test("SCN-GOV-014-1 the block sits under Quickstart and holds three commands in order, and New project follows", () => {
    const lines = readme.split("\n");
    const q = lines.indexOf("## Quickstart");
    const h = lines.indexOf(HEAD);
    expect(q).toBeGreaterThan(-1);
    expect(h).toBeGreaterThan(q);
    // the heading sits outside fenced blocks, and no other section sits between the two
    expect(headingsOutsideFences(lines.slice(q + 1, h))).toEqual([]);
    expect(bashAfter(readme, h)).toEqual(["npx -y spec-ctx init --all", "npx -y spec-ctx adopt", "npx -y spec-ctx context <task>"]);
    const end = lines.findIndex((l, i) => i > h && l.startsWith("## "));
    const body = lines.slice(h, end).join("\n");
    expect(body).toContain("\n### New project\n");
    // REQ-ADOPT-006 the gate step comes after the three commands
    expect(body.indexOf("baseline write")).toBeGreaterThan(body.indexOf("context <task>"));
  });

  test("SCN-GOV-014-3 the text names the files that init and adopt write, and the undo of adopt", () => {
    const lines = readme.split("\n");
    const h = lines.indexOf(HEAD);
    const end = lines.findIndex((l, i) => i > h && l.startsWith("### New project"));
    const body = lines.slice(h, end).join("\n");
    for (const w of ["spec-ctx.toml", ".claude/skills", ".agents/skills", "openspec/config.yaml", ".gitignore", "git checkout openspec/ spec-ctx.toml", "revert", "adopt-report.md"]) expect(body, w).toContain(w);
    expect(body).toMatch(/`adopt` only adds IDs to headers/);
    // the fence test: a heading inside a fenced block does not count
    expect(headingsOutsideFences(["```bash", "## not a heading", "```"])).toEqual([]);
    expect(headingsOutsideFences(["## a heading"])).toEqual(["## a heading"]);
  });

  test("SCN-GOV-014-2 the reference starts the existing path with the same three commands", () => {
    const lines = reference.split("\n");
    const at = lines.indexOf("### Existing OpenSpec project");
    expect(at).toBeGreaterThan(-1);
    const cmds = bashAfter(reference, at).map((l) => l.replace(/^(npx( -y)? spec-ctx|specctx) /, ""));
    expect(cmds.map((l) => l.split(" ")[0])).toEqual(["init", "adopt", "context"]);
    // the gate lines follow under a later step
    const end = lines.findIndex((l, i) => i > at && l.startsWith("#"));
    const body = lines.slice(at, end).join("\n");
    expect(body.indexOf("baseline write")).toBeGreaterThan(body.indexOf("context <task>"));
    expect(body.indexOf("gate --strict")).toBeGreaterThan(body.indexOf("baseline write"));
    expect(body).toContain("Then, to gate the old debt");
    expect(body).toContain("baseline:");
  });
});
