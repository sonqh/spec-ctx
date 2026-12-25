// Covers: REQ-GOV-006
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { defaults } from "../../src/config.ts";
import { REPO } from "../helpers.ts";

const readme = readFileSync(join(REPO, "README.md"), "utf8");
const lines = readme.split("\n");
/** The one picture: its text for a screen reader, and its file. */
const PICTURE = /^!\[([^\]]+)\]\(https:\/\/raw\.githubusercontent\.com\/sonqh\/spec-ctx\/main\/(docs\/assets\/[\w-]+\.svg)\)$/;

/** The lines of one `## ` section, without its heading. */
function section(head: string): string[] {
  const at = lines.indexOf(head);
  expect(at, head).toBeGreaterThan(-1);
  const end = lines.findIndex((l, i) => i > at && l.startsWith("## "));
  return lines.slice(at + 1, end < 0 ? undefined : end);
}

describe("README order", () => {
  test("SCN-GOV-006-1 line 3 is a short headline with task, and retrieval comes before the optional workflow", () => {
    expect(lines[0]).toBe("# spec-ctx");
    const headline = lines[2]!;
    expect(headline.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(25);
    expect(headline).toContain("task");
    let at = lines.findIndex((l) => PICTURE.test(l));
    expect(at, "the picture").toBeGreaterThan(2);
    for (const h of ["## See what your agent gets", "## Why use it", "## Start in two minutes", "## Ask from any side", "## Add proof when you want it", "## Questions", "## Documentation"]) {
      const i = lines.indexOf(h);
      expect(i, h).toBeGreaterThan(at);
      at = i;
    }
  });

  test("SCN-GOV-006-5 the example shows task context and its sources", () => {
    const example = section("## See what your agent gets").join("\n");
    expect(example).toContain("npx -y spec-ctx context add-mfa/1.1");
    for (const value of ["REQ-UA-002", "SCN-UA-002-1", "src/login.ts:1", "tests/login.test.ts:1"]) expect(example).toContain(value);
    expect(example).not.toContain("task start");
  });

  test("SCN-GOV-006-2 maintainer content lives in docs/CONTRIBUTING.md", () => {
    expect(readme.match(/^## Develop/gm)).toBeNull();
    const contrib = readFileSync(join(REPO, "docs/CONTRIBUTING.md"), "utf8");
    for (const h of ["## Develop", "## Layout", "## IDs", "## Gate steps"]) expect(contrib).toContain(`\n${h}\n`);
    // the config note of SPECCTX_OPENSPEC moved to the reference
    expect(readFileSync(join(REPO, "docs/reference.md"), "utf8")).toContain("`SPECCTX_OPENSPEC`");
  });

  test("SCN-GOV-006-3 the picture and its text hold the same three figures, and the one for context is the default budget", () => {
    const [, alt, file] = PICTURE.exec(lines.find((l) => PICTURE.test(l))!)!;
    const figures = (s: string): string[] => [...new Set(s.match(/\d{1,3}(?:,\d{3})+/g))].sort();
    expect(figures(alt!)).toHaveLength(3);
    expect(figures(readFileSync(join(REPO, file!), "utf8"))).toEqual(figures(alt!));
    expect(alt).toContain(`spec-ctx context is ${defaults().bundle.budget.toLocaleString("en-US")}`);
    // a figure of docs/metrics changes with a release, so the README names no file there
    expect(readme).not.toContain("docs/metrics/");
  });
});
