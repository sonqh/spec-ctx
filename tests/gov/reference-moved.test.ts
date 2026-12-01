// Covers: REQ-GOV-006, REQ-DIST-012
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const reference = readFileSync(join(REPO, "docs/reference.md"), "utf8");

/** The lines of one `## ` section of the reference, without its heading. Fenced lines count as text. */
function section(head: string): string {
  const lines = reference.split("\n");
  const at = lines.indexOf(head);
  expect(at, head).toBeGreaterThan(-1);
  const end = lines.findIndex((l, i) => i > at && l.startsWith("## "));
  return lines.slice(at + 1, end < 0 ? undefined : end).join("\n");
}

describe("REQ-GOV-006 detail moved from the README to the reference", () => {
  test("SCN-GOV-006-4 the graph section holds the mermaid block and the related example", () => {
    const body = section("## How it finds the context");
    const mermaid = /```mermaid\n([\s\S]*?)```/.exec(body);
    expect(mermaid).not.toBeNull();
    expect(mermaid![1]).toMatch(/^graph LR/);
    for (const w of ["REQ-UA-004", "Covers", "SCN-UA-004-1", "SCN-UA-004-2", "add-mfa/1.3"]) expect(mermaid![1], w).toContain(w);
    expect(body).toContain("$ specctx related REQ-UA-004");
  });

  test("SCN-GOV-006-4 the skill section names the skills, the handoff, and the stops", () => {
    const body = section("## The specctx-run skill");
    for (const w of ["specctx-bootstrap", "specctx-next", "specctx-done", "handoff write", ".claude/skills", ".agents/skills", "task start", "task done"]) expect(body, w).toContain(w);
  });

  test("the journal section says what the journal holds and how to turn it off", () => {
    const body = section("## Report a bug");
    for (const w of [".ctx/local/runs.jsonl", "SPECCTX_JOURNAL=0", "specctx report", "gh issue create"]) expect(body, w).toContain(w);
  });
});

describe("REQ-DIST-012 rerun security boundary in the reference", () => {
  test("SCN-DIST-012-1 the rerun section names each term of the boundary", () => {
    const body = section("## GitHub Action rerun");
    for (const w of ["pull_request_target", "workflow_run", "contents: read", "secrets", "approval", "fork pull requests", "fetch-depth: 0"]) expect(body, w).toContain(w);
    expect(body).toContain("strict: true");
  });
});
