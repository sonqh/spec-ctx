// Covers: REQ-GOV-028, SCN-GOV-028-1, SCN-GOV-028-2
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/record-archive-goldens.mjs");
const FIX = join(REPO, "tests/fixtures/archive");
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

/** A fake upstream. It rebuilds the tree and the output that the stored expected.json holds for the case in SPECCTX_UPSTREAM_CASE. */
function fake(): { cmd: string; log: string } {
  tmp = mkdtempSync(join(tmpdir(), "compare-archive-"));
  const script = join(tmp, "fake.mjs");
  const log = join(tmp, "log.txt");
  writeFileSync(script, `import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const name = process.env.SPECCTX_UPSTREAM_CASE;
appendFileSync(${JSON.stringify(log)}, process.env.SPECCTX_UPSTREAM_VERSION + " " + process.argv.slice(2).join(" ") + "\\n");
const want = JSON.parse(readFileSync(join(${JSON.stringify(FIX)}, name, "expected.json"), "utf8"));
const p = (n) => String(n).padStart(2, "0");
const d = new Date();
const date = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
const change = process.argv[3];
if (!want.active) rmSync(join("openspec", "changes", change), { recursive: true, force: true });
rmSync(join("openspec", "specs"), { recursive: true, force: true });
for (const [f, text] of Object.entries(want.specs)) { mkdirSync(dirname(join("openspec", "specs", f)), { recursive: true }); writeFileSync(join("openspec", "specs", f), text); }
for (const a of want.archive) mkdirSync(join("openspec", "changes", "archive", a.split("DATE").join(date)), { recursive: true });
if (name === "bad-dest-exists" && process.env.FAKE_MARK) want.output = want.output.split("×").join("✖") + (process.env.FAKE_MARK === "word" ? " again" : "");
console.log(want.output.split("<root>").join(process.cwd()).split("DATE").join(date));
process.exit(want.exit);
`);
  return { cmd: `${process.execPath} ${script}`, log };
}

const snapshot = (): string[] => readdirSync(FIX).sort().map((n) => (n.includes(".") ? n : readFileSync(join(FIX, n, "expected.json"), "utf8")));

function compare(extra: Record<string, string>) {
  const f = fake();
  const before = snapshot();
  const r = spawnSync("node", [SCRIPT, "--compare", "--version", "9.9.9"], { encoding: "utf8", env: cleanEnv({ PATH: process.env.PATH ?? "", SPECCTX_UPSTREAM_CMD: f.cmd, ...extra }) });
  expect(snapshot()).toEqual(before);
  return { r, log: readFileSync(f.log, "utf8") };
}

describe("archive recorder error mark", () => {
  test("SCN-GOV-028-1 another mark is no difference", () => {
    const { r } = compare({ FAKE_MARK: "mark" });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(r.stdout).not.toContain("bad-dest-exists");
  });

  test("SCN-GOV-028-2 other text still differs", () => {
    const { r } = compare({ FAKE_MARK: "word" });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("archive/bad-dest-exists: differs in output");
  });
});
