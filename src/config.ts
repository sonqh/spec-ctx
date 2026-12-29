// REQ-DIST-002 spec-ctx.toml with defaults from REQ-IDX-001 and REQ-QRY-003.
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { parse } from "smol-toml";

/** REQ-IDX-016 one declared ID kind: a name, the pattern of the whole ID, and where the one defining site lives. */
export interface IdKind {
  name: string;
  pattern: string;
  site: "heading" | "title";
  /** the header level of a `heading` site */
  level: number;
  /** text before the ID in a `heading` site, or null */
  label: string | null;
  /** globs of the files that define the kind. Empty means every scanned markdown file. */
  files: string[];
  /** REQ-IDX-027 a citation in a code or test file links to the ID. Absent means off. */
  code?: true;
}

/** REQ-IDX-016 the kinds that the index knows. A declared name never equals one of them, in any case. */
export const BUILTIN_KINDS = ["req", "scn", "adr", "decision", "task", "code", "test", "change", "cap"];

export interface Config {
  scan: {
    specs: string[];
    changes: string[];
    decisions: string[];
    code: string[];
    tests: string[];
    ignore: string[];
  };
  /** REQ-ADOPT-010 `brackets` picks the header form that adopt and id new write (027/D2). */
  ids: { caps: string[]; task_pattern: string; paths: Record<string, string>; brackets: boolean; /** REQ-IDX-016 the ID kinds that the project declares with `[[ids.kind]]`. */ kinds: IdKind[] };
  bundle: { budget: number; depth: number };
  verify: { timeout_s: number; /** REQ-VER-018 globs of the JUnit reports. Empty is off. */ junit: string[] };
  gate: { markdown: string[]; base: string; /** REQ-DIST-024 the opt in command of the upstream validate. An empty string is off. */ openspec: string };
  /** REQ-LOOP-003 the Verify failure cap and the archive stop (024/D6, ADR-006 item 4). */
  /** REQ-LOOP-020 `commit` opts in to one git commit per task (ADR-012). */
  loop: { max_attempts: number; archive: "ask" | "auto"; commit: "off" | "task" };
  /** REQ-CLI-010 the prefix of every command that spec-ctx prints for a person or agent to run (043/D1). */
  cli: { run: string };
  /** REQ-LEARN-001 the skills that next names before the plan question and after the last task (ADR-017). */
  skills: { plan: string[]; review: string[] };
}


export const CONFIG_FILE = "spec-ctx.toml";

export function defaults(): Config {
  return {
    scan: {
      specs: ["openspec/specs/**/*.md"],
      changes: ["openspec/changes/**/*.md"],
      decisions: ["decisions/*.md"],
      code: ["src/**"],
      tests: ["tests/**"],
      ignore: [],
    },
    ids: { caps: [], task_pattern: "\\d+\\.\\d+", paths: {}, brackets: false, kinds: [] },
    bundle: { budget: 8000, depth: 1 },
    verify: { timeout_s: 600, junit: [] },
    // REQ-DIST-002 the gate lints nothing unless the project opts in (022/D1, ADR-006 item 9)
    gate: { markdown: [], base: "origin/main", openspec: "" },
    loop: { max_attempts: 3, archive: "ask", commit: "off" },
    cli: { run: "specctx" },
    skills: { plan: [], review: [] },
  };
}

export class ConfigError extends Error {}

function strList(v: unknown, key: string): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v) && v.every((x) => typeof x === "string")) return v as string[];
  throw new ConfigError(`${CONFIG_FILE}: ${key} must be a string or a list of strings.`);
}

const KIND_KEYS = ["name", "pattern", "site", "level", "label", "files", "code"];

/**
 * REQ-IDX-021 a path or glob under `openspec/`, after a leading `./`, `..` steps, and backslashes are resolved.
 * The compare ignores case on Windows.
 */
export function underOpenspec(path: string): boolean {
  const parts: string[] = [];
  for (const seg of path.split("\\").join("/").split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  const first = parts[0] ?? "";
  const name = process.platform === "win32" ? first.toLowerCase() : first;
  return parts.length > 1 && name === "openspec";
}

/** REQ-IDX-016 validate the `[[ids.kind]]` tables. Each fault gives one line that names the key. */
function idKinds(v: unknown): IdKind[] {
  if (!Array.isArray(v) || !v.every((x) => x !== null && typeof x === "object" && !Array.isArray(x))) {
    throw new ConfigError(`${CONFIG_FILE}: ids.kind must be a list of tables. Write [[ids.kind]].`);
  }
  const out: IdKind[] = [];
  (v as Record<string, unknown>[]).forEach((t, i) => {
    const at = `ids.kind[${i}]`;
    for (const k of Object.keys(t)) {
      if (!KIND_KEYS.includes(k)) throw new ConfigError(`${CONFIG_FILE}: ${at}.${k} is not a key. Use ${KIND_KEYS.join(", ")}.`);
    }
    const name = t.name;
    if (typeof name === "string" && BUILTIN_KINDS.includes(name.toLowerCase())) throw new ConfigError(`${CONFIG_FILE}: ${at}.name ${name} is a built-in kind.`);
    if (typeof name !== "string" || !/^[a-z][a-z0-9-]*$/.test(name)) {
      throw new ConfigError(`${CONFIG_FILE}: ${at}.name must be a lower case word.`);
    }
    if (out.some((k) => k.name === name)) throw new ConfigError(`${CONFIG_FILE}: ${at}.name ${name} is declared twice.`);
    if (typeof t.pattern !== "string" || !t.pattern) throw new ConfigError(`${CONFIG_FILE}: ${at}.pattern must be a string that is not empty.`);
    let re: RegExp;
    try {
      re = new RegExp(`^(?:${t.pattern})$`);
    } catch {
      throw new ConfigError(`${CONFIG_FILE}: ${at}.pattern is not a regular expression.`);
    }
    if (re.test("")) throw new ConfigError(`${CONFIG_FILE}: ${at}.pattern must not match an empty string.`);
    // REQ-IDX-016 the scan tests a pattern alone, but a named group still clashes with the next kind or a later engine (091/D8)
    if (/\(\?<(?![=!])/.test(t.pattern)) throw new ConfigError(`${CONFIG_FILE}: ${at}.pattern must not hold a named group. Write (...) or (?:...).`);
    if (t.site !== "heading" && t.site !== "title") throw new ConfigError(`${CONFIG_FILE}: ${at}.site must be "heading" or "title".`);
    let level = 3;
    if ("level" in t) {
      if (t.site !== "heading") throw new ConfigError(`${CONFIG_FILE}: ${at}.level needs site "heading".`);
      if (typeof t.level !== "number" || !Number.isInteger(t.level) || t.level < 1 || t.level > 6) {
        throw new ConfigError(`${CONFIG_FILE}: ${at}.level must be an integer from 1 to 6.`);
      }
      level = t.level;
    }
    let label: string | null = null;
    if ("label" in t) {
      if (t.site !== "heading") throw new ConfigError(`${CONFIG_FILE}: ${at}.label needs site "heading".`);
      if (typeof t.label !== "string" || !t.label.trim()) throw new ConfigError(`${CONFIG_FILE}: ${at}.label must be a string that is not empty.`);
      label = t.label.trim();
    }
    const files = "files" in t ? strList(t.files, `${at}.files`) : [];
    // REQ-IDX-021 OpenSpec owns the grammar under openspec/, so no declared kind defines an ID there (ADR-014)
    for (const g of files) {
      if (underOpenspec(g)) throw new ConfigError(`${CONFIG_FILE}: ${at}.files ${g} is under openspec/. A declared kind cannot define an ID under openspec/.`);
    }
    if ("code" in t && typeof t.code !== "boolean") throw new ConfigError(`${CONFIG_FILE}: ${at}.code must be true or false.`);
    // REQ-IDX-027 the key is absent when it is off, so the index of a repo that does not set it stays as it was
    out.push({ name, pattern: t.pattern, site: t.site, level: t.site === "title" ? 1 : level, label, files, ...(t.code === true ? { code: true as const } : {}) });
  });
  return out;
}

/** REQ-LEARN-001 one list of [skills]. A name needs no quotes in a printed command, and no command reads it as an option. */
function skillNames(v: unknown, key: string): string[] {
  const names = strList(v, key);
  names.forEach((n, i) => {
    if (!/^[A-Za-z0-9._:/][A-Za-z0-9._:/-]*$/.test(n)) {
      throw new ConfigError(`${CONFIG_FILE}: ${key} holds the name ${JSON.stringify(n)}. Use only letters, digits, and . _ : / - in a name, and no - at the start.`);
    }
    if (names.indexOf(n) !== i) throw new ConfigError(`${CONFIG_FILE}: ${key} names ${n} twice.`);
  });
  return names;
}

/** Read the config of a project root. A missing file gives all defaults. */
export function loadConfig(root: string): Config {
  const cfg = defaults();
  const p = join(root, CONFIG_FILE);
  if (!existsSync(p)) return cfg;
  let raw: Record<string, unknown>;
  try {
    raw = parse(readFileSync(p, "utf8")) as Record<string, unknown>;
  } catch (e) {
    throw new ConfigError(`${p}: the file is not valid TOML. ${(e as Error).message.split("\n")[0]}`);
  }
  const sec = (name: string): Record<string, unknown> => {
    const v = raw[name];
    return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  };
  const scan = sec("scan");
  for (const k of Object.keys(cfg.scan) as (keyof Config["scan"])[]) {
    if (k in scan) cfg.scan[k] = strList(scan[k], `scan.${k}`);
  }
  const ids = sec("ids");
  if ("caps" in ids) cfg.ids.caps = strList(ids.caps, "ids.caps");
  if ("task_pattern" in ids) {
    if (typeof ids.task_pattern !== "string") throw new ConfigError(`${CONFIG_FILE}: ids.task_pattern must be a string.`);
    cfg.ids.task_pattern = ids.task_pattern;
  }
  if ("paths" in ids) {
    const v = ids.paths;
    if (v === null || typeof v !== "object" || Array.isArray(v) || !Object.values(v).every((x) => typeof x === "string")) {
      throw new ConfigError(`${CONFIG_FILE}: ids.paths must be a table of code = "capability path".`);
    }
    cfg.ids.paths = { ...(v as Record<string, string>) };
  }
  // REQ-ADOPT-010 the header form that adopt and id new write (027/D2)
  if ("brackets" in ids) {
    if (typeof ids.brackets !== "boolean") throw new ConfigError(`${CONFIG_FILE}: ids.brackets must be true or false.`);
    cfg.ids.brackets = ids.brackets;
  }
  if ("kind" in ids) cfg.ids.kinds = idKinds(ids.kind);
  const bundle = sec("bundle");
  for (const k of ["budget", "depth"] as const) {
    if (k in bundle) {
      const v = bundle[k];
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0) {
        throw new ConfigError(`${CONFIG_FILE}: bundle.${k} must be an integer of 0 or more.`);
      }
      cfg.bundle[k] = v;
    }
  }
  const verify = sec("verify");
  if ("timeout_s" in verify) {
    const v = verify.timeout_s;
    if (typeof v !== "number" || !(v > 0)) throw new ConfigError(`${CONFIG_FILE}: verify.timeout_s must be a number above 0.`);
    cfg.verify.timeout_s = v;
  }
  // REQ-VER-018 a report lives in the project, so a glob that leaves it is a mistake
  if ("junit" in verify) {
    const globs = strList(verify.junit, "verify.junit");
    for (const g of globs) {
      if (!g.trim() || isAbsolute(g) || g.split(/[\\/]/).includes("..")) throw new ConfigError(`${CONFIG_FILE}: verify.junit holds ${JSON.stringify(g)}. Use a path or glob inside the project.`);
    }
    cfg.verify.junit = globs;
  }
  // REQ-DIST-002 the globs that gate lints
  const gate = sec("gate");
  if ("markdown" in gate) cfg.gate.markdown = strList(gate.markdown, "gate.markdown");
  // REQ-DIST-024 the key [gate] openspec is a command string. An empty string is off. Any other type is a config error (082/D8).
  if ("openspec" in gate) {
    if (typeof gate.openspec !== "string") throw new ConfigError(`${CONFIG_FILE}: gate.openspec must be a string.`);
    cfg.gate.openspec = gate.openspec;
  }
  // REQ-ADOPT-008 the ref whose merge base with HEAD holds the baseline that gate compares with (020/D5)
  if ("base" in gate) {
    if (typeof gate.base !== "string" || !gate.base.trim()) throw new ConfigError(`${CONFIG_FILE}: gate.base must be a string that is not empty.`);
    cfg.gate.base = gate.base;
  }
  // REQ-LOOP-003 the loop keys (024/D6)
  const loop = sec("loop");
  if ("max_attempts" in loop) {
    const v = loop.max_attempts;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1) throw new ConfigError(`${CONFIG_FILE}: loop.max_attempts must be an integer of 1 or more.`);
    cfg.loop.max_attempts = v;
  }
  if ("archive" in loop) {
    const v = loop.archive;
    if (v !== "ask" && v !== "auto") throw new ConfigError(`${CONFIG_FILE}: loop.archive must be "ask" or "auto".`);
    cfg.loop.archive = v;
  }
  // REQ-LOOP-020 off by default, so a tool that a stranger adopts writes no commit unasked (ADR-012 item 2)
  if ("commit" in loop) {
    const v = loop.commit;
    if (v !== "off" && v !== "task") throw new ConfigError(`${CONFIG_FILE}: loop.commit must be "off" or "task".`);
    cfg.loop.commit = v;
  }
  // REQ-CLI-010 the run prefix of printed commands (043/D1)
  const cli = sec("cli");
  if ("run" in cli) {
    if (typeof cli.run !== "string" || !cli.run.trim()) throw new ConfigError(`${CONFIG_FILE}: cli.run must be a string that is not empty.`);
    cfg.cli.run = cli.run.trim();
  }
  // REQ-LEARN-001 a typo in this section would skip a review with no word, so another key is an error
  if ("skills" in raw) {
    const v = raw.skills;
    if (v === null || typeof v !== "object" || Array.isArray(v)) throw new ConfigError(`${CONFIG_FILE}: skills must be a table. Write [skills].`);
    for (const [k, list] of Object.entries(v)) {
      if (k !== "plan" && k !== "review") throw new ConfigError(`${CONFIG_FILE}: skills.${k} is not a key. Use plan, review.`);
      cfg.skills[k] = skillNames(list, `skills.${k}`);
    }
  }
  return cfg;
}

/** The file that `specctx init` writes. Each key has a comment above it. */
export const INIT_TEXT = `# spec-ctx configuration. Every key is optional. A missing key takes its default.

[scan]
# Main specs. Markdown files with requirement and scenario headers.
specs = ["openspec/specs/**/*.md"]
# Active and archived OpenSpec changes.
changes = ["openspec/changes/**/*.md"]
# Decision records.
decisions = ["decisions/*.md"]
# Source files that carry code tags. A code tag is a comment with a REQ ID.
code = ["src/**"]
# Test files that carry Covers tags and scenario IDs.
tests = ["tests/**"]
# Paths that the scan skips.
ignore = []

[ids]
# Capability codes. check reports a REQ whose code is not in this list. id new accepts only these codes.
# An empty list turns the rule off, and id new accepts any code of 2 to 6 upper case letters.
caps = []
# Pattern of the task number in a tasks.md checkbox.
task_pattern = '\\d+\\.\\d+'
# true makes adopt and id new write the ID in square brackets, [REQ-UA-001], as OpenSpec PR #1979 reads it.
# false writes the bare form, REQ-UA-001. The scan reads both forms.
brackets = false

[bundle]
# Default character budget of a bundle.
budget = 8000
# Default depth of related entries in a bundle.
depth = 1

[verify]
# Seconds before task done stops a Verify command.
timeout_s = 600
# JUnit reports that your tests write. The results command reads them. task done refuses a run that skips every test.
# To turn it on, remove the comment sign of the next line and write your path. Let git ignore the reports.
# junit = ["reports/**/*.xml"]

[gate]
# Markdown globs that gate lints with the tells and STE linters. Empty means no lint.
# To turn it on, set markdown = ["openspec/**/*.md", "decisions/*.md", "docs/**/*.md", "*.md"]. The spec-ctx repository opts in.
markdown = []
# The ref whose merge base with HEAD holds the baseline that gate compares with. New entries fail the gate.
base = "origin/main"

[loop]
# Verify failures on one task before task done writes a question and the loop stops.
max_attempts = 3
# "ask" stops before archive for a human. "auto" lets the loop archive when the gate passes.
archive = "ask"
# "task" makes task done write one git commit per task. "off" writes no commit.
commit = "off"

# Skills that the next command asks the agent to run. A name is a skill, an agent type, or the path of a SKILL.md.
# plan runs before the plan question. review runs after the last task, before the gate.
# To turn it on, remove the comment signs of the next three lines and write your names.
# [skills]
# plan = ["product-manager", "architect"]
# review = ["docs/skills/review/SKILL.md"]
`;
