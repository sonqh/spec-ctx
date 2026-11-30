// REQ-CLI-016 the loader of the archive goldens. It reads saved files and starts no process.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const FIXTURES = join(import.meta.dirname, "..", "fixtures", "archive");
export const REPLAY = join(import.meta.dirname, "..", "fixtures", "archive-replay");

export interface Golden {
  name: string;
  dir: string;
  change: string;
  kind: "archive" | "proposal";
  openspec: string;
  exit: number;
  output: string;
  /** The folders of openspec/changes/archive/ after the run, with the date as DATE. */
  archive: string[];
  /** True when the change folder is still under openspec/changes/. */
  active: boolean;
  /** Every file under openspec/specs/ after the run, by relative path. */
  specs: Record<string, string>;
}

export interface Rules {
  checks: Record<string, { fail: string[]; pass: string[] }>;
  operations: string[];
  deviations: Record<string, string>;
}

export function loadRules(): Rules {
  return JSON.parse(readFileSync(join(FIXTURES, "rules.json"), "utf8")) as Rules;
}

/** Every fixture repo that has a saved expected.json, in name order. */
export function loadGoldens(): Golden[] {
  return readdirSync(FIXTURES)
    .filter((n) => statSync(join(FIXTURES, n)).isDirectory() && existsSync(join(FIXTURES, n, "expected.json")))
    .sort()
    .map((name) => {
      const dir = join(FIXTURES, name);
      const c = JSON.parse(readFileSync(join(dir, "case.json"), "utf8")) as { change: string; kind: "archive" | "proposal" };
      const e = JSON.parse(readFileSync(join(dir, "expected.json"), "utf8")) as Omit<Golden, "name" | "dir" | "change" | "kind">;
      return { name, dir, change: c.change, kind: c.kind, ...e };
    });
}

export interface ReplayMeta {
  chain?: boolean;
  change?: string;
  folder?: string;
  commit: string;
  caps?: string[];
  cap?: string;
  steps?: string[];
  kinds: string[];
}
export interface KnownDiff {
  change: string;
  cap: string;
  reason: string;
  sha256: string | null;
}

export function loadReplay(): { name: string; dir: string; meta: ReplayMeta }[] {
  return readdirSync(REPLAY)
    .filter((n) => statSync(join(REPLAY, n)).isDirectory())
    .sort()
    .map((name) => ({ name, dir: join(REPLAY, name), meta: JSON.parse(readFileSync(join(REPLAY, name, "meta.json"), "utf8")) as ReplayMeta }));
}

export function loadKnownDiffs(): KnownDiff[] {
  return (JSON.parse(readFileSync(join(REPLAY, "known-diffs.json"), "utf8")) as { entries: KnownDiff[] }).entries;
}
