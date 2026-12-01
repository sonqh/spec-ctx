// REQ-DIST-022 helpers for the upstream tests: shim scripts in a temp dir. No test starts OpenSpec or reaches the network.
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { validateRepo } from "../../src/validate/run.ts";
import type { Project } from "../helpers.ts";

export interface ShimOpts {
  /** The JSON text to print on stdout. Absent prints no report. */
  report?: string;
  /** A line to print before the report, as npx may. */
  banner?: string;
  /** Text for stderr. */
  stderr?: string;
  exit?: number;
  /** A shell line to run before everything else. */
  pre?: string;
}

/** Write a shim next to the project root, outside the scanned tree. It records its arguments in `<name>.args`. */
export function shim(p: Project, name: string, o: ShimOpts = {}): { path: string; args: string } {
  const dir = join(dirname(p.root), "shims");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${name}.sh`);
  const args = join(dir, `${name}.args`);
  const report = join(dir, `${name}.json`);
  if (o.report !== undefined) writeFileSync(report, o.report);
  const lines = ["#!/bin/sh", `printf '%s\\n' "$*" > '${args}'`];
  if (o.pre) lines.push(o.pre);
  if (o.banner) lines.push(`echo '${o.banner}'`);
  if (o.report !== undefined) lines.push(`cat '${report}'`);
  if (o.stderr) lines.push(`echo '${o.stderr}' >&2`);
  lines.push(`exit ${o.exit ?? 0}`);
  writeFileSync(path, lines.join("\n") + "\n");
  chmodSync(path, 0o755);
  return { path, args };
}

/** A report that agrees with the native verdict of the project. `edit` may change the items first. */
export function agreeingReport(p: Project, strict: boolean, edit?: (items: ReturnType<typeof validateRepo>) => void): string {
  const items = validateRepo(p.root, strict);
  edit?.(items);
  return JSON.stringify({ items, summary: {}, version: "2.2.0" });
}
