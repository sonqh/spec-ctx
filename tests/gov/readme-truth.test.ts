// Covers: REQ-GOV-016, REQ-GOV-017
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const readme = readFileSync(join(REPO, "README.md"), "utf8");
const lines = readme.split("\n");

/** The lines of one `## ` section, without its heading. */
function section(head: string): string[] {
  const at = lines.indexOf(head);
  expect(at, head).toBeGreaterThan(-1);
  const end = lines.findIndex((l, i) => i > at && l.startsWith("## "));
  return lines.slice(at + 1, end < 0 ? undefined : end);
}

describe("REQ-GOV-016 README leads with retrieval", () => {
  test("SCN-GOV-016-1 the tagline names IDs, specs, and one task, and the CLI line is there", () => {
    expect(lines[2]).toContain("IDs");
    expect(lines[2]).toContain("specs");
    expect(lines[2]).toContain("task");
    expect(readme).toContain("with or without the OpenSpec CLI");
    expect(readme).not.toContain("No OpenSpec CLI required");
  });

  test("SCN-GOV-016-2 the try-it block holds query, bundle, and context, and no task command", () => {
    const a = readme.indexOf("<!-- try:begin -->");
    const b = readme.indexOf("<!-- try:end -->");
    const block = readme.slice(a, b);
    for (const c of ["query", "bundle", "context"]) expect(block, c).toMatch(new RegExp(`^npx -y spec-ctx ${c} `, "m"));
    expect(block).not.toContain("task start");
    expect(block).not.toContain("task done");
    // a copy with a loop line fails the same check
    expect(`${block}\nnpx -y spec-ctx task start x\n`).toContain("task start");
  });
});

describe("REQ-GOV-017 README names the OpenSpec listing", () => {
  test("SCN-GOV-017-1 the listing sentence, the link, and no claim of official support", () => {
    expect(readme).toContain("](https://openspec.dev/docs/community)");
    expect(readme).toContain("independent project");
    expect(readme).toContain("Community projects");
    for (const l of lines.filter((x) => x.toLowerCase().includes("endorse"))) expect(l, l).toContain("not endorse");
    expect(lines.filter((x) => x.toLowerCase().includes("official support"))).toEqual([]);
  });

  test("SCN-GOV-017-2 the Status section keeps the OpenSpec#1967 line and drops 2157", () => {
    const status = section("## Status").join("\n");
    expect(status).toContain("https://github.com/Fission-AI/OpenSpec/issues/1967");
    expect(status).not.toContain("2157");
    expect(readme).not.toContain("2157");
  });
});
