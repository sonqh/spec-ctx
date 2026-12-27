// Covers: REQ-GOV-014, REQ-ADOPT-006
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const readme = readFileSync(join(REPO, "README.md"), "utf8");
const reference = readFileSync(join(REPO, "docs/reference.md"), "utf8");
const HEAD = "## Start in two minutes";

/** The first bash block after a line, as its command lines. */
function bashAfter(text: string, at: number): string[] {
  const lines = text.split("\n");
  const open = lines.findIndex((l, i) => i > at && l.startsWith("```bash"));
  const close = lines.findIndex((l, i) => i > open && l.startsWith("```"));
  return lines.slice(open + 1, close).map((l) => l.replace(/\s+#.*$/, "").trim()).filter(Boolean);
}

function quickstart(): string {
  const start = readme.indexOf(`\n${HEAD}\n`);
  expect(start).toBeGreaterThan(-1);
  const end = readme.indexOf("\n## ", start + HEAD.length + 2);
  return readme.slice(start, end);
}

describe("REQ-GOV-014 README block for an own repo", () => {
  test("SCN-GOV-014-1 the step with IDs shows setup, citation, and context in order", () => {
    const at = quickstart().indexOf("\n**3. Add IDs");
    expect(at).toBeGreaterThan(-1);
    const step = quickstart().slice(at);
    // the search for the ID follows the setup in the same block
    expect(bashAfter(step, 0).slice(0, 2)).toEqual(["npx -y spec-ctx init", "npx -y spec-ctx adopt"]);
    const citation = step.indexOf("[REQ-ORD-002]");
    expect(citation).toBeGreaterThan(step.indexOf("npx -y spec-ctx adopt"));
    expect(step.indexOf("npx -y spec-ctx context free-delivery/1.1")).toBeGreaterThan(citation);
  });

  test("SCN-GOV-014-3 the quickstart lists the setup files and how to undo adoption", () => {
    const body = quickstart();
    for (const value of ["spec-ctx.toml", ".gitignore", "adopt-report.md", "revert the commit"]) expect(body).toContain(value);
  });

  test("SCN-GOV-014-2 the reference starts the existing path with the same three commands", () => {
    const lines = reference.split("\n");
    const at = lines.indexOf("### Existing OpenSpec project");
    expect(at).toBeGreaterThan(-1);
    const cmds = bashAfter(reference, at).map((l) => l.replace(/^(npx( -y)? spec-ctx|specctx) /, ""));
    expect(cmds).toEqual(["init", "adopt", "context <task>"]);
    // the gate lines follow under a later step
    const end = lines.findIndex((l, i) => i > at && l.startsWith("#"));
    const body = lines.slice(at, end).join("\n");
    expect(body.indexOf("baseline write")).toBeGreaterThan(body.indexOf("context <task>"));
    expect(body.indexOf("gate --strict")).toBeGreaterThan(body.indexOf("baseline write"));
    expect(body).toContain("Then, to gate the old debt");
    expect(body).toContain("baseline:");
  });
});
