// Covers: REQ-LEARN-001, SCN-LEARN-001-1, SCN-LEARN-001-2, SCN-LEARN-001-3
import { afterEach, describe, expect, test } from "vitest";
import { defaults, loadConfig } from "../../src/config.ts";
import { Project } from "../helpers.ts";

let p: Project;
afterEach(() => p?.cleanup());

const bad = async (body: string, key: string): Promise<void> => {
  p.write("spec-ctx.toml", `[skills]\n${body}\n`);
  for (const cmd of ["status", "next"]) {
    const r = await p.run(cmd);
    expect(r.code, `${cmd}: ${body}`).toBe(2);
    expect(r.err, `${cmd}: ${body}`).toContain(`spec-ctx.toml: ${key} `);
  }
};

describe("[skills] in spec-ctx.toml", () => {
  test("SCN-LEARN-001-1 both lists keep their names in order", () => {
    p = new Project();
    expect(defaults().skills).toEqual({ plan: [], review: [] });
    expect(loadConfig(p.root).skills).toEqual({ plan: [], review: [] });
    p.write("spec-ctx.toml", '[skills]\nplan = ["product-manager", "docs/skills/x/SKILL.md"]\nreview = ["engineering:code-review"]\n');
    expect(loadConfig(p.root).skills).toEqual({ plan: ["product-manager", "docs/skills/x/SKILL.md"], review: ["engineering:code-review"] });
    // one name can be in both lists, and a missing list stays empty
    p.write("spec-ctx.toml", '[skills]\nreview = ["architect"]\n');
    expect(loadConfig(p.root).skills).toEqual({ plan: [], review: ["architect"] });
    p.write("spec-ctx.toml", '[skills]\nplan = ["architect"]\nreview = ["architect"]\n');
    expect(loadConfig(p.root).skills).toEqual({ plan: ["architect"], review: ["architect"] });
  });

  test("SCN-LEARN-001-2 another character exits 2 and names the key", async () => {
    p = new Project();
    await bad('plan = ["code review"]', "skills.plan");
    await bad("review = ['it\"s']", "skills.review");
    await bad('review = ["it\'s"]', "skills.review");
    await bad('plan = ["a$(id)"]', "skills.plan");
    await bad('plan = ["a\\nb"]', "skills.plan");
    await bad('plan = ["kiểm"]', "skills.plan");
    await bad('plan = [""]', "skills.plan");
    // the shell needs no quotes, but the command would read this name as an option
    await bad('plan = ["--change"]', "skills.plan");
  });

  test("SCN-LEARN-001-2 a name that occurs twice, another key, or another type exits 2", async () => {
    p = new Project();
    await bad('review = ["architect", "x", "architect"]', "skills.review");
    await bad('gate = ["architect"]', "skills.gate");
    await bad("plan = 5", "skills.plan");
    p.write("spec-ctx.toml", 'skills = ["architect"]\n');
    const r = await p.run("status");
    expect(r.code).toBe(2);
    expect(r.err).toContain("spec-ctx.toml: skills must be a table");
  });

  test("SCN-LEARN-001-3 init writes the section as comments", async () => {
    p = new Project(null);
    expect((await p.run("init")).code).toBe(0);
    const text = p.read("spec-ctx.toml");
    expect(text).toContain("\n# [skills]\n");
    expect(text).not.toMatch(/^\s*(\[skills\]|plan\b|review\b)/m);
    expect(loadConfig(p.root).skills).toEqual({ plan: [], review: [] });
    // the example is valid once the user removes the comment signs
    const example = text.split("\n").filter((l) => /^# (\[skills\]|(plan|review) = )/.test(l)).map((l) => l.slice(2));
    expect(example).toHaveLength(3);
    p.write("spec-ctx.toml", example.join("\n") + "\n");
    expect(loadConfig(p.root).skills.plan.length).toBeGreaterThan(0);
    expect(loadConfig(p.root).skills.review.length).toBeGreaterThan(0);
  });
});
