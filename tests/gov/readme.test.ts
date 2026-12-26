// Covers: REQ-GOV-006
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { defaults } from "../../src/config.ts";
import { COVERS, Project, REPO, TAG } from "../helpers.ts";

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
    expect(example).toContain("npx -y spec-ctx context free-delivery/1.1");
    for (const value of ["REQ-ORD-002", "SCN-ORD-002-1", "src/delivery.ts:1", "tests/delivery.test.ts:1"]) expect(example).toContain(value);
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

/** A spec file of the online shop: its head, then the rule for free delivery with a limit in dollars. */
const freeDelivery = (head: string, limit: number): string =>
  `${head}\n\n### Requirement: Free delivery\nThe shop SHALL deliver for free when the goods cost ${limit} dollars or more.\n\n#### Scenario: Order at the limit\n- **WHEN** a customer orders goods for ${limit} dollars\n- **THEN** the delivery is free\n`;
/** The other rule of the shop. It gives free delivery the ID REQ-ORD-002. */
const FEE = "### Requirement: Delivery fee\nThe shop SHALL add a delivery fee of 5 dollars to an order.\n\n#### Scenario: Small order\n- **WHEN** a customer orders goods for 20 dollars\n- **THEN** the customer pays 25 dollars\n";

/** The lines of the first fenced block of a kind in a section. */
function block(head: string, kind: string): string[] {
  const body = section(head);
  const from = body.indexOf(`\`\`\`${kind}`);
  expect(from, `${head}: ${kind}`).toBeGreaterThan(-1);
  return body.slice(from + 1, body.indexOf("```", from)).filter(Boolean);
}

describe("the README example on a real project", () => {
  const p = new Project(null);

  beforeAll(async () => {
    p.write("openspec/specs/orders/spec.md", freeDelivery(`# orders\n\n## Purpose\nHow a customer orders goods in the shop, and what an order costs.\n\n## Requirements\n\n${FEE}`, 50));
    p.write("openspec/changes/free-delivery/proposal.md", "## Why\nMany customers leave just below the limit.\n");
    p.write("openspec/changes/free-delivery/specs/orders/spec.md", freeDelivery("## MODIFIED Requirements", 35));
    p.write("openspec/changes/free-delivery/tasks.md", "## 1. Free delivery\n\n- [ ] 1.1 Lower the limit for free delivery\n");
    p.write("src/delivery.ts", `${TAG}ORD-002\nexport const fee = (goods: number) => (goods >= 50 ? 0 : 5);\n`);
    p.write("tests/delivery.test.ts", `// ${COVERS}REQ-ORD-002\n`);
    for (const command of block("## Start in two minutes", "bash")) expect((await p.run(...command.split(" ").slice(3))).code, command).toBe(0);
  });
  afterAll(() => p.cleanup());

  test("SCN-GOV-006-5 the quickstart finds the ID, and context prints each line of the example in the same order", async () => {
    expect((await p.run("query", "free")).out.split("\n")).toContain(block("## Start in two minutes", "text")[0]);
    const cited = block("## Start in two minutes", "markdown")[0]!;
    const tasks = "openspec/changes/free-delivery/tasks.md";
    p.write(tasks, p.read(tasks).replace(cited.replace(/ \[REQ-.*$/, ""), cited));
    p.touchForward(tasks);
    const real = (await p.run("context", "free-delivery/1.1")).out.split("\n");
    let at = -1;
    for (const line of block("## See what your agent gets", "text")) {
      // the example leaves out status labels, so each label that it keeps must be in the real line
      const same = (l: string): boolean => (line.startsWith("-- ") ? line.split(" | ").every((w) => l.split(" | ").includes(w)) : l === line);
      at = real.findIndex((l, i) => i > at && same(l));
      expect(at, line).toBeGreaterThan(-1);
    }
  });

  test("REQ-GOV-006 each lookup of the table runs", async () => {
    const rows = section("## Ask from any side").flatMap((l) => /`npx -y spec-ctx ([^`]+)`/.exec(l.startsWith("| ") ? l : "")?.[1] ?? []);
    expect(rows).toHaveLength(5);
    for (const row of rows) expect((await p.run(...row.split(" "))).code, row).toBe(0);
  });
});
