// Covers: REQ-IDX-025, SCN-IDX-025-1, SCN-IDX-025-2
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { REPO } from "../helpers.ts";

const MODULE = "ids/grammar.ts";
const EXEMPT = [MODULE, "assets.generated.ts"];

// The shapes of an ID pattern. Each one reads source text, so a regular expression and a string both count.
const SHAPES = [
  // a kind, then a class, a group, a digit escape, or a wildcard: the text after `REQ-` is not fixed
  /(?:REQ|SCN|ADR)\)?\\*-(?:\[|\(|\\+[dwS]|\.[+*{])/,
  // a kind, then a part of the module by its name
  /(?:REQ|SCN|ADR)\)?\\*-\$\{(?:CAP|NUM|SUB)\}/,
  // a kind, then a part built at run time, then more pattern
  /(?:REQ|SCN|ADR)\)?-\$\{[^}]*\}-(?:\$\{[^}]*\}-)?(?:\[|\(|\\)/,
  // a choice of kinds
  /(?:REQ|SCN|ADR)\|(?:REQ|SCN|ADR)/,
  // a capability code as a character class, with a length or before a number
  /\[A-Z[^\]]*\]\{\d+,\d*\}/,
  /\[A-Z[^\]]*\](?:[+*]|\{[\d,]+\})\)?-\(?(?:\\+d|\[0-9|\[\\+d)/,
];

const isComment = (line: string): boolean => /^\s*(?:\/\/|\*|\/\*)/.test(line);

/** `file:line` for each line of a `.ts` file under `dir` that declares an ID pattern, except the files in `exempt`. */
function declares(dir: string, exempt: readonly string[]): string[] {
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const abs = join(d, e.name);
      const rel = relative(dir, abs).split(sep).join("/");
      if (e.isDirectory()) walk(abs);
      else if (rel.endsWith(".ts") && !exempt.includes(rel)) {
        readFileSync(abs, "utf8").split("\n").forEach((line, i) => {
          if (!isComment(line) && SHAPES.some((s) => s.test(line))) out.push(`${rel}:${i + 1}`);
        });
      }
    }
  };
  walk(dir);
  return out;
}

let tmp: string | null = null;
afterEach(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true });
  tmp = null;
});

/** A temp source tree with one file at `ids/copy.ts`. */
function planted(lines: string[]): string {
  tmp = mkdtempSync(join(tmpdir(), "specctx-grammar-"));
  mkdirSync(join(tmp, "ids"));
  writeFileSync(join(tmp, "ids/copy.ts"), lines.join("\n"));
  return tmp;
}

describe("one module declares the ID patterns", () => {
  test("SCN-IDX-025-1 no other source file declares an ID pattern", () => {
    expect(declares(join(REPO, "src"), EXEMPT)).toEqual([]);
  });

  test("SCN-IDX-025-1 the search finds the patterns of the module itself, and the module imports nothing", () => {
    expect(declares(join(REPO, "src"), ["assets.generated.ts"]).filter((h) => h.startsWith(`${MODULE}:`)).length).toBeGreaterThan(4);
    expect(readFileSync(join(REPO, "src", MODULE), "utf8")).not.toMatch(/^\s*import\b|\bimport\(|\brequire\(|^\s*export\b.*\bfrom\b/m);
  });

  test.each([
    ["a regular expression", String.raw`const A = /\b(REQ-[A-Z]{2,6}-\d{3})\b/g;`],
    ["a string", String.raw`const A = "SCN-[A-Z]{2,6}-\\d{3}-\\d+";`],
    ["a number alone", String.raw`const A = /^ADR-(\d{3})$/;`],
    ["a built part", "const A = new RegExp(`^REQ-${cap}-(\\\\d{3})$`);"],
    ["two built parts", "const A = new RegExp(`^SCN-${cap}-${num}-(\\\\d+)$`);"],
    ["the parts of the module by name", "const A = new RegExp(`^REQ-${CAP}-${NUM}$`);"],
    ["a number part by name", "const A = new RegExp(`^ADR-${NUM}$`);"],
    ["an escaped dash", String.raw`const A = /REQ\-[A-Z]+/;`],
    ["any token after the dash", String.raw`const A = /REQ-\S+/;`],
    ["a choice of kinds", String.raw`const A = "(REQ|SCN|ADR)-";`],
    ["a group of kinds", String.raw`const A = /(?:REQ|SCN)-[^\s]+/;`],
    ["a character class for the digits", String.raw`const A = "# ADR-[0-9]";`],
    ["a capability code alone", String.raw`const A = /^[A-Z]{2,6}$/;`],
    ["a capability class with any length", String.raw`const A = /[A-Z0-9]+-\d+/;`],
  ])("SCN-IDX-025-2 a copy as %s names the file and the line", (_, copy) => {
    expect(declares(planted(["// a new file", copy]), EXEMPT)).toEqual(["ids/copy.ts:2"]);
  });

  test("SCN-IDX-025-2 a comment, a built ID, and help text are no copy", () => {
    const dir = planted([
      "// REQ-[A-Z]{2,6} in a comment",
      "const id = `REQ-${cap}-${pad(n)}`;",
      'const help = "The kind is REQ, SCN, ADR, or DEC. Add [REQ-<CAP>-NNN] to the line.";',
      "const form = new RegExp(`^${reqId(cap)}$`);",
    ]);
    expect(declares(dir, EXEMPT)).toEqual([]);
  });
});
