// Covers: REQ-GOV-006
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { defaults } from "../../src/config.ts";
import { git, put } from "../git/repo.ts";
import { cleanEnv, Project, REPO, type Run } from "../helpers.ts";
import { toyProject } from "./guide.ts";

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
    for (const h of ["## See what your agent gets", "## Why use it", "## Start in two minutes", "## Ask from any side", "## Add proof when you want it", "## Run several agents at once (preview)", "## Questions", "## Documentation"]) {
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

/** The lines of each fenced block of a kind in a section, in order. */
function blocks(head: string, kind: string): string[][] {
  const out: string[][] = [];
  let open: string[] | null = null;
  for (const l of section(head)) {
    if (open && l === "```") open = null;
    else if (open) open.push(l);
    else if (l === `\`\`\`${kind}`) out.push((open = []));
    else if (l.startsWith("```")) open = [];
  }
  expect(out.length, `${head}: ${kind}`).toBeGreaterThan(0);
  return out.map((b) => b.filter(Boolean));
}

const START = "## Start in two minutes";
const EXAMPLE = "## See what your agent gets";

/** The shop of the guide in a fresh folder with one commit, and a way to run a command there. */
function shop(): { p: Project; top: string; run: (...args: string[]) => Promise<Run> } {
  const p = new Project(null);
  const made = spawnSync("bash", ["-c", toyProject()], { cwd: p.root, env: cleanEnv(), encoding: "utf8" });
  expect(made.status, made.stderr).toBe(0);
  const top = realpathSync(p.path("spec-ctx-try"));
  git(top, "add", "-A");
  git(top, "commit", "-qm", "the shop");
  return { p, top, run: (...args) => p.runIn(top, ...args) };
}

describe("the README example on the toy project of the guide", () => {
  const { p, top, run } = shop();
  let first: Run;
  let last: Run;
  let changed = "";

  beforeAll(async () => {
    const [look, ids] = blocks(START, "bash");
    expect(look).toHaveLength(1);
    first = await run(...look![0]!.split(" ").slice(3));
    changed = git(top, "status", "--porcelain");
    for (const command of ids!) {
      last = await run(...command.split(" ").slice(3));
      expect(last.code, command).toBe(0);
    }
  });
  afterAll(() => p.cleanup());

  test("REQ-GOV-006 step 1 of the quickstart needs no setup, gives the rule of the task, and changes no file that git tracks", () => {
    expect(first.code, first.err).toBe(0);
    for (const s of ["Lower the limit for free delivery", "35 dollars or more"]) expect(first.out, s).toContain(s);
    expect(changed).toBe("");
  });

  test("SCN-GOV-006-5 the quickstart finds the ID, and context prints each line of the example in the same order", async () => {
    expect(last.out.split("\n")).toContain(blocks(START, "text")[0]![0]);
    const cited = blocks(START, "markdown").flat().find((l) => l.startsWith("- [ ] "))!;
    const tasks = "spec-ctx-try/openspec/changes/free-delivery/tasks.md";
    p.write(tasks, p.read(tasks).replace(cited.replace(/ \[REQ-.*$/, ""), cited));
    p.touchForward(tasks);
    const real = (await run("context", "free-delivery/1.1")).out.split("\n");
    let at = -1;
    for (const line of blocks(EXAMPLE, "text")[0]!) {
      // the example leaves out status labels, so each label that it keeps must be in the real line
      const same = (l: string): boolean => (line.startsWith("-- ") ? line.split(" | ").every((w) => l.split(" | ").includes(w)) : l === line);
      at = real.findIndex((l, i) => i > at && same(l));
      expect(at, line).toBeGreaterThan(-1);
    }
  });

  test("REQ-GOV-006 each lookup of the table runs", async () => {
    const rows = section("## Ask from any side").flatMap((l) => /`npx -y spec-ctx ([^`]+)`/.exec(l.startsWith("| ") ? l : "")?.[1] ?? []);
    expect(rows).toHaveLength(5);
    for (const row of rows) expect((await run(...row.split(" "))).code, row).toBe(0);
  });
});

describe("the README example of several agents", () => {
  const { p, top, run } = shop();
  const second = join(p.root, "second");
  const at = (dir: string, ...args: string[]): Promise<Run> => p.runIn(dir, ...args);
  /** one approved change with one task that names one file */
  const plan = (n: number, change: string, title: string, id: string, file: string): void => {
    const dir = `openspec/changes/${change}`;
    put(top, `${dir}/proposal.md`, `## Why\n${title}.\n`);
    put(top, `${dir}/design.md`, `## Context\n${title}.\n`);
    if (id !== "REQ-ORD-002") put(top, `${dir}/specs/orders/spec.md`, `## ADDED Requirements\n\n### Requirement: ${id} ${title}\nThe shop SHALL offer this.\n\n#### Scenario: ${id.replace("REQ", "SCN")}-1 Offer\n- **WHEN** a customer asks\n- **THEN** the shop offers it\n`);
    put(top, `${dir}/tasks.md`, `## 1. ${title}\n\n- [ ] 1.1 Build it in \`${file}\` [${id}] Verify: \`node --test tests/${change}.test.ts\`\n`);
    put(top, `.ctx/questions/${n}-abcdef.json`, JSON.stringify({ n, asked_at: "2026-01-01T00:00:00Z", task: change, text: "plan?", status: "resolved", stage: "plan", verdict: "approved" }));
  };

  beforeAll(async () => {
    for (const command of ["init", "adopt"]) expect((await run(command)).code, command).toBe(0);
    plan(1, "express", "Express delivery", "REQ-ORD-003", "src/delivery.ts");
    plan(2, "free-delivery", "Free delivery", "REQ-ORD-002", "src/delivery.ts");
    plan(3, "gift-card", "Gift card", "REQ-ORD-004", "src/gift-card.ts");
    git(top, "add", "-A");
    git(top, "commit", "-qm", "three plans");
    git(top, "worktree", "add", "-q", "-b", "second", second);
  });
  afterAll(() => p.cleanup());

  test("REQ-GOV-006 next gives two agents different work, and lanes prints each line of the example", async () => {
    for (const [dir, task] of [[top, "express/1.1"], [second, "gift-card/1.1"]] as const) {
      expect(JSON.parse((await at(dir, "next", "--json")).out)).toMatchObject({ action: "start", task });
      expect((await at(dir, "task", "start", task)).code, task).toBe(0);
    }
    const real = (await at(second, "lanes")).out.replaceAll(top, "/home/you/shop").split("\n");
    expect(real.filter((l) => /^\S+\/1 /.test(l))).toEqual(blocks("## Run several agents at once (preview)", "text")[0]);
    for (const task of ["express/1.1", "free-delivery/1.1"]) expect((await at(second, "task", "start", task)).code, task).toBe(1);
  });
});
