// Covers: REQ-GOV-006
import { readdirSync, readFileSync } from "node:fs";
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

describe("README order", () => {
  test("SCN-GOV-006-1 line 3 is a short headline with task, and the sections come in the new order", () => {
    expect(lines[0]).toBe("# spec-ctx");
    const headline = lines[2]!;
    expect(headline.split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(25);
    expect(headline).toContain("task");
    let at = -1;
    for (const h of ["## What you get", "## Why it exists", "## Measured", "## Quickstart", "## See it work", "## How it works", "## Your agent and CI", "## Documentation", "## Limits", "## Contribute", "## License"]) {
      const i = lines.indexOf(h);
      expect(i, h).toBeGreaterThan(at);
      at = i;
    }
    for (const gone of ["## Demo", "## The problem", "## What OpenSpec is", "## The optional loop skill", "## Status", "## The life cycle for agents"]) expect(lines.indexOf(gone), gone).toBe(-1);
    // the table holds the header, the rule, and four outcomes
    const table = section("## What you get").filter((l) => l.startsWith("| "));
    expect(table[0]).toBe("| Without | With spec-ctx |");
    expect(table).toHaveLength(6);
    // the status lines live in Limits
    const limits = section("## Limits").join("\n");
    expect(limits).toContain("Archived: ");
    expect(limits).toContain("0.6.0");
  });

  test("SCN-GOV-006-5 See it work holds six numbered steps, each with its SVG clip and a You see line", () => {
    const from = lines.indexOf("## See it work");
    const to = lines.indexOf("## How it works");
    let at = from;
    for (let n = 1; n <= 6; n++) {
      const i = lines.findIndex((l, k) => k > at && k < to && l.startsWith(`### ${n}. `));
      expect(i, `### ${n}.`).toBeGreaterThan(at);
      const near = lines.slice(i + 1, i + 5);
      const img = near.findIndex((l) => new RegExp(`^!\\[[^\\]]+\\]\\(https://raw\\.githubusercontent\\.com/sonqh/spec-ctx/main/docs/demo/clips/${n}-[a-z]+\\.svg\\)$`).test(l));
      expect(img, `clip ${n}`).toBeGreaterThan(-1);
      expect(near[img + 1] ?? "", `you see ${n}`).toMatch(/^You see: /);
      at = i;
    }
  });

  test("SCN-GOV-006-2 maintainer content lives in docs/CONTRIBUTING.md", () => {
    expect(readme.match(/^## Develop/gm)).toBeNull();
    const contrib = readFileSync(join(REPO, "docs/CONTRIBUTING.md"), "utf8");
    for (const h of ["## Develop", "## Layout", "## IDs", "## Gate steps"]) expect(contrib).toContain(`\n${h}\n`);
    // the config note of SPECCTX_OPENSPEC moved to the reference
    expect(readFileSync(join(REPO, "docs/reference.md"), "utf8")).toContain("`SPECCTX_OPENSPEC`");
  });

  test("SCN-GOV-006-3 Measured cites the newest metrics file and its total row, and nothing before it names docs/metrics", () => {
    const at = lines.indexOf("## Measured");
    expect(at).toBeGreaterThan(0);
    expect(lines.slice(0, at).filter((l) => l.includes("docs/metrics/"))).toEqual([]);
    const body = section("## Measured");
    const newest = readdirSync(join(REPO, "docs/metrics")).filter((n) => /^\d{4}-\d{2}-\d{2}\.md$/.test(n)).sort().pop()!;
    // the anchors of src/stats/merge.ts: a line that starts `The newest file is`, and a `| total |` row
    const pathLine = body.find((l) => l.startsWith("The newest file is"));
    expect(pathLine).toBeDefined();
    expect(pathLine).toContain(`\`docs/metrics/${newest}\``);
    const total = readFileSync(join(REPO, "docs/metrics", newest), "utf8").split("\n").find((l) => l.startsWith("| total |"))!;
    expect(body).toContain(total);
  });
});
