// Covers: REQ-GOV-016, REQ-GOV-017, REQ-GOV-019, REQ-GOV-012, REQ-DIST-012
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const readme = readFileSync(join(REPO, "README.md"), "utf8");
const lines = readme.split("\n");
const BASE = "https://github.com/sonqh/spec-ctx/blob/main/";

/** The lines of one `## ` section, without its heading. */
function section(head: string): string[] {
  const at = lines.indexOf(head);
  expect(at, head).toBeGreaterThan(-1);
  const end = lines.findIndex((l, i) => i > at && l.startsWith("## "));
  return lines.slice(at + 1, end < 0 ? undefined : end);
}

/** The GitHub slugs of the headings of a markdown text, outside fenced blocks. */
function slugs(text: string): string[] {
  let fenced = false;
  const out: string[] = [];
  for (const l of text.split("\n")) {
    if (l.startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    const m = !fenced && /^#{1,6} (.+)$/.exec(l);
    if (m) out.push(m[1]!.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-"));
  }
  return out;
}

describe("REQ-GOV-016 README leads with outcomes", () => {
  test("SCN-GOV-016-1 the first lines name the task, the proof, and the CLI line", () => {
    const first = lines.slice(0, lines.findIndex((l) => l.startsWith("## "))).join("\n");
    expect(first).toContain("task");
    expect(first).toContain("done");
    expect(first).toContain("with or without the OpenSpec CLI");
    expect(readme).not.toContain("No OpenSpec CLI required");
  });

  test("SCN-GOV-016-2 the table names the four outcomes, and the file stays short", () => {
    const table = section("## What you get").join("\n");
    for (const w of ["context", "check", "task done", "stale", "handoff write"]) expect(table, w).toContain(w);
    expect(lines.length).toBeLessThanOrEqual(180);
  });
});

describe("REQ-GOV-017 README names the OpenSpec listing", () => {
  test("SCN-GOV-017-1 the listing sentence, the link, and no claim of official support", () => {
    expect(readme).toContain("](https://openspec.dev/docs/community)");
    expect(readme).toContain("Listed in the OpenSpec Community");
    expect(readme).toContain("independent project");
    for (const l of lines.filter((x) => x.toLowerCase().includes("endorse"))) expect(l, l).toContain("not endorse");
    for (const w of ["official support", "certif", "partner"]) expect(lines.filter((x) => x.toLowerCase().includes(w)), w).toEqual([]);
  });

  test("SCN-GOV-017-2 the README keeps the OpenSpec#1967 link and drops 2157", () => {
    expect(readme).toContain("https://github.com/Fission-AI/OpenSpec/issues/1967");
    expect(readme).not.toContain("2157");
  });
});

describe("REQ-GOV-019 README states the limits of its evidence", () => {
  test("SCN-GOV-019-1 Measured says where the numbers come from and what they do not show", () => {
    const body = section("## Measured").join("\n");
    for (const w of ["this repository", "self-reported", "independent benchmark", "token", "cost", "accuracy"]) expect(body, w).toContain(w);
  });

  test("SCN-GOV-019-2 one line says that a passing Verify proves the configured check only", () => {
    expect(lines.some((l) => l.includes("Verify") && l.includes("configured check passed") && l.includes("does not prove"))).toBe(true);
  });
});

describe("README links", () => {
  test("SCN-GOV-012-2 the README holds no try marker and links the guide section", () => {
    expect(readme).not.toContain("<!-- try:begin -->");
    expect(readme).not.toContain("<!-- try:end -->");
    expect(readme).toContain(`](${BASE}docs/getting-started.md#try-it-on-a-toy-project)`);
  });

  test("SCN-DIST-012-1 the README links the security boundary of the reference", () => {
    expect(readme).toContain(`](${BASE}docs/reference.md#github-action-rerun)`);
  });

  test("each link with an anchor reaches a heading outside fenced blocks, by the GitHub slug", () => {
    const found = [...readme.matchAll(/\]\((https:\/\/github\.com\/sonqh\/spec-ctx\/blob\/main\/([^)#\s]+)#([^)\s]+))\)/g)];
    expect(found.length).toBeGreaterThanOrEqual(3);
    for (const m of found) {
      const file = join(REPO, m[2]!);
      expect(existsSync(file), m[2]).toBe(true);
      expect(slugs(readFileSync(file, "utf8")), m[1]).toContain(m[3]);
    }
    // a heading inside a fence does not count, and a missing anchor fails
    expect(slugs("```\n## Inside\n```\n## Outside Now\n")).toEqual(["outside-now"]);
  });

  test("each repository link without an anchor reaches a file", () => {
    for (const m of readme.matchAll(/\]\(https:\/\/github\.com\/sonqh\/spec-ctx\/blob\/main\/([^)#\s]+)\)/g)) expect(existsSync(join(REPO, m[1]!)), m[1]).toBe(true);
  });
});
