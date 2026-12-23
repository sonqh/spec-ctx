// REQ-CLI-017 REQ-CLI-019 the native `new change`: the folder and .openspec.yaml of OpenSpec 2.2.0, with its name rules and refusals.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { localDate } from "../archive/plan.ts";
import { cloneChanges } from "../git/refs.ts";
import { changeFolder } from "../index/changepath.ts";
import { configSchema, SCHEMA } from "./state.ts";

export class NewChangeError extends Error {}

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

/** The message of validateChangeName in OpenSpec 2.2.0 for a bad name, or null for a good one. */
export function nameError(name: string): string | null {
  if (!name) return "Change name cannot be empty";
  if (name.length > 200) return "Change name is too long (200 characters max)";
  if (KEBAB.test(name)) return null;
  if (/[A-Z]/.test(name)) return "Change name must be lowercase (use kebab-case)";
  if (/\s/.test(name)) return "Change name cannot contain spaces (use hyphens instead)";
  if (/_/.test(name)) return "Change name cannot contain underscores (use hyphens instead)";
  if (name.startsWith("-")) return "Change name cannot start with a hyphen";
  if (name.endsWith("-")) return "Change name cannot end with a hyphen";
  if (/--/.test(name)) return "Change name cannot contain consecutive hyphens";
  if (/[^a-z0-9-]/.test(name)) return "Change name can only contain lowercase letters, numbers, and hyphens";
  return "Change name must follow kebab-case convention (e.g., add-auth, refactor-db)";
}

interface Folder {
  dir: string;
  name: string;
}

/** The change folders of this worktree, active and archived. */
export function localChanges(root: string): Folder[] {
  const out: Folder[] = [];
  for (const parent of ["openspec/changes", "openspec/changes/archive"]) {
    if (!existsSync(join(root, parent))) continue;
    for (const n of readdirSync(join(root, parent)).sort()) {
      const f = changeFolder(`${parent}/${n}/x.md`);
      if (f && f.dir === `${parent}/${n}` && statSync(join(root, f.dir)).isDirectory()) out.push(f);
    }
  }
  return out;
}

const numberOf = (name: string): number | null => {
  const m = /^(\d+)-/.exec(name);
  return m ? Number(m[1]) : null;
};

/** REQ-CLI-019 refuse a number that a change here or elsewhere in the clone has (094/D4). */
function checkNumber(root: string, name: string, warn: (line: string) => void): void {
  const num = numberOf(name);
  if (num === null) return;
  const all = [
    ...localChanges(root).map((c) => ({ ...c, where: "in this worktree" })),
    ...cloneChanges(root, warn).map((c) => ({ ...c, where: `${c.source.startsWith("branch ") ? "on" : "in"} ${c.source}` })),
  ];
  const held = all.find((c) => numberOf(c.name) === num);
  if (!held) return;
  const width = name.indexOf("-");
  const next = Math.max(...all.map((c) => numberOf(c.name) ?? 0)) + 1;
  throw new NewChangeError(`${held.dir} ${held.where} has the change number ${name.slice(0, width)}. The next free number is ${String(next).padStart(width, "0")}.`);
}

export interface Ops {
  mkdir: (path: string) => void;
  write: (path: string, text: string) => void;
}

const REAL: Ops = { mkdir: (p) => void mkdirSync(p, { recursive: true }), write: (p, t) => writeFileSync(p, t) };

/**
 * Create openspec/changes/<name>/ with .openspec.yaml. It checks everything before the first write.
 * A failed write removes every file and folder that this run created, in reverse order, and rethrows.
 * `warn` takes one line, with no line end, for each part of the clone that git could not read (REQ-IDS-008, 094/D3).
 */
export function newChange(root: string, name: string, now: Date = new Date(), ops: Ops = REAL, warn: (line: string) => void = () => {}): { path: string; schema: string } {
  const bad = nameError(name);
  if (bad !== null) throw new NewChangeError(bad);
  const schema = configSchema(root) ?? SCHEMA;
  if (schema !== SCHEMA) throw new NewChangeError(`Unknown schema '${schema}'. Available: ${SCHEMA}`);
  const os = join(root, "openspec");
  const dir = join(os, "changes", name);
  if (existsSync(dir)) throw new NewChangeError(`Change '${name}' already exists at openspec/changes/${name}`);
  checkNumber(root, name, warn);
  const made: string[] = [];
  const dirOf = (p: string): void => {
    const fresh = !existsSync(p);
    ops.mkdir(p);
    if (fresh) made.push(p);
  };
  try {
    // a parent that is new comes first in `made`, so the reverse order removes the child before it
    if (!existsSync(join(os, "changes"))) dirOf(join(os, "changes"));
    dirOf(dir);
    dirOf(join(os, "specs"));
    dirOf(join(os, "changes", "archive"));
    if (!existsSync(join(os, "config.yaml")) && !existsSync(join(os, "config.yml"))) {
      ops.write(join(os, "config.yaml"), `schema: ${SCHEMA}\n`);
      made.push(join(os, "config.yaml"));
    }
    ops.write(join(dir, ".openspec.yaml"), `schema: ${schema}\ncreated: ${localDate(now)}\n`);
    return { path: `openspec/changes/${name}`, schema };
  } catch (e) {
    for (const p of made.reverse()) rmSync(p, { recursive: true, force: true });
    throw e;
  }
}
