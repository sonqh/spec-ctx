// REQ-GOV-006 REQ-GOV-012 the guide, its marked block, and the toy project that the block builds. The README shows the same project.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO } from "../helpers.ts";

export const BEGIN = "<!-- try:begin -->";
export const END = "<!-- try:end -->";
export const NPX = "npx -y spec-ctx";
export const guide = readFileSync(join(REPO, "docs/getting-started.md"), "utf8");

/** The text between the two markers, without the fence lines. */
export function markedBlock(): string {
  const a = guide.indexOf(BEGIN);
  const b = guide.indexOf(END);
  if (a < 0 || b < a) return "";
  return guide
    .slice(a + BEGIN.length, b)
    .split("\n")
    .filter((l) => !/^\s*```/.test(l))
    .join("\n");
}

/** The part of the block before its first spec-ctx command. It makes the folder `spec-ctx-try` with the project. */
export const toyProject = (): string => markedBlock().split(`\n${NPX}`)[0]!;
