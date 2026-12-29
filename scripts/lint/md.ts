// REQ-LINT-005 both linters on the markdown of this repository, with baseline 0. File names as arguments replace the globs.
import { readFileSync } from "node:fs";
import { markdownFiles } from "../../src/util/markdown.ts";
import { lintSte } from "./ste.ts";
import { lintTells } from "./tells.ts";

const GLOBS = "*.md decisions/*.md openspec/**/*.md docs/**/*.md skills/**/*.md schemas/**/*.md";
/** ADR-005 the one rule that this repository does not follow. */
const SKIP = "synonym-rotation";

const named = process.argv.slice(2);
const files = named.length ? named : markdownFiles(process.cwd(), GLOBS);
let found = 0;
for (const f of files) {
  const text = readFileSync(f, "utf8").replace(/\r\n?/g, "\n");
  const hard = [
    ...lintTells(text).filter((x) => x.level === "hard").map((x) => ({ ...x, rule: `tells:${x.rule}` })),
    ...lintSte(text, f).findings.filter((x) => x.level === "advisory-free" && x.rule !== SKIP).map((x) => ({ ...x, rule: `ste:${x.rule}` })),
  ];
  for (const x of hard) console.log(`${f}:${x.line}: ${x.rule}: ${x.match}`);
  found += hard.length;
}
console.log(found ? `lint: fail, ${found} finding(s)` : `lint: ok (${files.length} file(s))`);
process.exitCode = found ? 1 : 0;
