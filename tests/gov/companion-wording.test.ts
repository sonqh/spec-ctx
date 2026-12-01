// Covers: REQ-GOV-020, SCN-GOV-020-1, SCN-GOV-020-2, SCN-GOV-020-3
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { COMMANDS } from "../../src/cli/args.ts";
import { commandPage, HELP, TABLE } from "../../src/cli/help.ts";
import { REPO } from "../helpers.ts";

const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");

/** Every file under `dir` with the extension, as repo relative paths. */
function walk(dir: string, ext: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(REPO, dir))) {
    const rel = `${dir}/${name}`;
    if (statSync(join(REPO, rel)).isDirectory()) out.push(...walk(rel, ext));
    else if (name.endsWith(ext)) out.push(rel);
  }
  return out;
}

/** The user facing files of REQ-GOV-020. Dated records, ADRs, archived changes, and goldens stay out. */
function files(): { name: string; text: string }[] {
  const list: { name: string; text: string }[] = [];
  const add = (name: string, text: string): void => void list.push({ name, text });
  for (const f of ["README.md", "CLAUDE.md", "package.json"]) add(f, read(f));
  for (const n of readdirSync(join(REPO, "docs"))) if (n.endsWith(".md")) add(`docs/${n}`, read(`docs/${n}`));
  for (const root of ["skills", ".claude/skills", ".agents/skills"]) {
    for (const f of walk(root, ".md")) if (/\/specctx-/.test(f)) add(f, read(f));
  }
  add("help text", [HELP, ...TABLE.map(commandPage)].join("\n"));
  const log = read("CHANGELOG.md");
  const i = log.indexOf("## Unreleased");
  const rest = log.slice(i + 1);
  const j = rest.search(/\n## /);
  add("CHANGELOG.md Unreleased", j < 0 ? log.slice(i) : log.slice(i, i + 1 + j));
  return list;
}

describe("companion wording", () => {
  test("SCN-GOV-020-1 no file says that spec-ctx needs no OpenSpec CLI", () => {
    const bad = ["needs no OpenSpec", "No OpenSpec CLI needed", "No OpenSpec CLI required", "starts no OpenSpec", "No OpenSpec program runs"];
    for (const f of files()) for (const s of bad) expect(f.text, `${f.name}: ${s}`).not.toContain(s);
    expect(COMMANDS.length).toBeGreaterThan(0);
  });

  test("SCN-GOV-020-2 the guide and the reference say with or without the CLI, and the description names OpenSpec requirements", () => {
    expect(read("docs/getting-started.md")).toContain("with or without the OpenSpec CLI");
    expect(read("docs/reference.md")).toContain("with or without the OpenSpec CLI");
    const desc = (JSON.parse(read("package.json")) as { description: string }).description;
    expect(desc).toContain("OpenSpec requirements");
  });

  test("SCN-GOV-020-3 the bug link names this repository and no file endorses by wording", () => {
    const up = read("src/cli/upstream.ts");
    expect(up).toContain("github.com/sonqh/spec-ctx");
    expect(up).not.toMatch(/github\.com\/[Ff]ission-?[Aa][Ii]/);
    expect(existsSync(join(REPO, "src/cli/upstream.ts"))).toBe(true);
    for (const f of [...files(), { name: "src/cli/upstream.ts", text: up }]) {
      for (const re of [/\bofficial\b/i, /\bendorsed\b/i, /supported by OpenSpec/i]) expect(f.text, `${f.name}: ${re}`).not.toMatch(re);
    }
  });
});
