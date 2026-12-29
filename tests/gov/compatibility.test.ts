// Covers: REQ-GOV-036, REQ-GOV-037, SCN-GOV-036-1, SCN-GOV-036-2, SCN-GOV-037-2, SCN-GOV-037-3, SCN-GOV-037-4, SCN-GOV-037-5
// The record holds the promise of docs/compatibility.md. An edit of the record is an edit of the promise.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { RULES } from "../../src/check/hints.ts";
import { COMMAND_FLAGS, COMMANDS, GLOBAL_FLAGS } from "../../src/cli/args.ts";
import { findHelp } from "../../src/cli/help.ts";
import { loadConfig, type Config } from "../../src/config.ts";
import { parsePlan } from "../../src/lanes/plan.ts";
import { ACTIONS } from "../../src/loop/next.ts";
import { Project, REPO } from "../helpers.ts";

interface Record_ {
  commands: Record<string, { exit: number[]; flags: Record<string, string>; json: Record<string, string> | null }>;
  global_flags: Record<string, string>;
  left_out: string[];
  /** old flags and keys that still parse and have no effect. The promise leaves them out. */
  no_effect: string[];
  config: Record<string, { default: unknown; example: unknown }>;
  actions: string[];
  rules: { hard: string[]; advisory: string[] };
  after: { valid: Record<string, unknown[]>; invalid: string[] };
}
const RECORD = JSON.parse(readFileSync(join(REPO, "tests/fixtures/compatibility/record.json"), "utf8")) as Record_;

let p: Project | undefined;
afterEach(() => {
  p?.cleanup();
  p = undefined;
});

/** A value in TOML. A table is an inline table. */
function toml(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(toml).join(", ")}]`;
  if (v !== null && typeof v === "object") return `{ ${Object.entries(v).map(([k, x]) => `${k} = ${toml(x)}`).join(", ")} }`;
  return JSON.stringify(v);
}

describe("compatibility record", () => {
  test("SCN-GOV-037-2 each command is in the promise or in the list that it leaves out", () => {
    expect([...Object.keys(RECORD.commands), ...RECORD.left_out].sort()).toEqual([...COMMANDS].sort());
  });

  test("SCN-GOV-037-2 the flags of every command", () => {
    expect(GLOBAL_FLAGS).toEqual(RECORD.global_flags);
  });

  for (const [name, r] of Object.entries(RECORD.commands)) {
    test(`SCN-GOV-037-2 the flags and exit codes of ${name}`, () => {
      const old = Object.keys(COMMAND_FLAGS[name]!).filter((f) => RECORD.no_effect.includes(`${name} --${f}`));
      expect(Object.fromEntries(Object.entries(COMMAND_FLAGS[name]!).filter(([f]) => !old.includes(f)))).toEqual(r.flags);
      expect(findHelp(name)!.exit.map(([code]) => Number(code))).toEqual(r.exit);
    });
  }

  test("SCN-GOV-037-3 the actions of next", () => {
    expect([...ACTIONS]).toEqual(RECORD.actions);
  });

  test("SCN-GOV-037-3 the rules of check", () => {
    const of = (level: string): string[] => Object.keys(RULES).filter((r) => RULES[r]!.level === level).sort();
    expect({ hard: of("hard"), advisory: of("advisory") }).toEqual(RECORD.rules);
  });

  /** The config as one flat table. `kinds` holds the parsed form of `[[ids.kind]]`. */
  const flat = (cfg: Config): Record<string, unknown> =>
    Object.fromEntries(Object.entries(cfg).flatMap(([sec, keys]) => Object.entries(keys as object).map(([k, v]) => [`${sec}.${k === "kinds" ? "kind" : k}`, v])).filter(([k]) => k !== "gate.oldMarkdown"));

  test("SCN-GOV-037-4 an empty file gives the recorded defaults, and no key is missing", () => {
    p = new Project(null);
    p.write("spec-ctx.toml", "");
    expect(flat(loadConfig(p.root))).toEqual(Object.fromEntries(Object.entries(RECORD.config).map(([k, v]) => [k, v.default])));
  });

  test("SCN-GOV-037-4 each recorded key takes a value", () => {
    p = new Project(null);
    const sections = new Map<string, string[]>();
    for (const [key, { example }] of Object.entries(RECORD.config)) {
      expect(example, key).not.toEqual(RECORD.config[key]!.default);
      const [sec, k] = key.split(".") as [string, string];
      sections.set(sec, [...(sections.get(sec) ?? []), `${k} = ${toml(example)}`]);
    }
    p.write("spec-ctx.toml", [...sections].map(([sec, lines]) => `[${sec}]\n${lines.join("\n")}\n`).join("\n"));
    const got = flat(loadConfig(p.root));
    for (const [key, { example }] of Object.entries(RECORD.config)) expect(got[key], key).toEqual(example);
  });

  const plan = (line: string): ReturnType<typeof parsePlan> => parsePlan(`## 1. A\n\n- [ ] 1.1 a\n\n## 2. B\n\n${line}\n\n- [ ] 2.1 b\n`);

  for (const [line, items] of Object.entries(RECORD.after.valid)) {
    test(`SCN-GOV-037-5 the line ${line}`, () => {
      const p = plan(line);
      expect(p.afterLines.map((l) => l.ok)).toEqual([true]);
      expect(p.lanes[1]!.after as unknown[]).toEqual(items);
    });
  }

  for (const line of RECORD.after.invalid) {
    test(`SCN-GOV-037-5 the invalid line ${line}`, () => {
      const p = plan(line);
      expect(p.afterLines.map((l) => l.ok)).toEqual([false]);
      expect(p.lanes[1]!.after).toBeNull();
    });
  }

  test("SCN-GOV-037-5 with no line, a group has no items and waits for all groups before it", () => {
    expect(plan("").lanes[1]!.after).toBeNull();
  });
});

describe("docs/compatibility.md", () => {
  const page = readFileSync(join(REPO, "docs/compatibility.md"), "utf8");
  /** the text under one heading */
  const section = (title: string): string => {
    const at = page.indexOf(`\n## ${title}\n`);
    expect(at, title).toBeGreaterThan(-1);
    return page.slice(at + 4).split("\n## ")[0]!;
  };
  const rows = (text: string): string[][] => text.split("\n").filter((l) => l.startsWith("| ")).slice(2).map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
  const spans = (text: string): string[] => [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);

  test("SCN-GOV-036-1 the page names the first version and the commands of the record", () => {
    expect(page).toContain("This promise starts with version 1.0.0");
    const text = section("Commands");
    const table = rows(text);
    expect(table.map(([c]) => spans(c!)[0]!).sort()).toEqual(Object.keys(RECORD.commands).sort());
    for (const [c, form] of table) {
      const json = RECORD.commands[spans(c!)[0]!]!.json;
      expect(form!.startsWith(json === null ? "None" : json.$ === "array" ? "A list" : "One object"), c).toBe(true);
    }
    expect(spans(text.split("\n").find((l) => l.startsWith("The promise leaves out"))!).sort()).toEqual([...RECORD.left_out].sort());
    expect(spans(text.split("\n").find((l) => l.startsWith("It also leaves out"))!).sort()).toEqual([...RECORD.no_effect].sort());
  });

  test("SCN-GOV-036-1 the config keys, the actions, and the After: lines of the record", () => {
    const keys = rows(section("Config keys")).flatMap(([sec, names]) => spans(names!).map((k) => `${spans(sec!)[0]!.slice(1, -1)}.${k}`));
    expect(keys.sort()).toEqual(Object.keys(RECORD.config).sort());
    expect(spans(section("The actions of `next`").split("\n").find((l) => l.startsWith("`plan`"))!.split(". ")[0]!)).toEqual(RECORD.actions);
    for (const line of spans(section("The `After:` line")).filter((x) => /^After: /.test(x))) expect(Object.keys(RECORD.after.valid)).toContain(line);
  });

  test("SCN-GOV-036-2 the reference links to the page", () => {
    expect(readFileSync(join(REPO, "docs/reference.md"), "utf8")).toContain("docs/compatibility.md)");
  });
});
