// Covers: REQ-GOV-022, SCN-GOV-022-1, SCN-GOV-022-2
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
if (process.env.FAKE_MUTATE && name === "bad-dup-added") want.output += " changed";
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

describe("archive recorder compare mode", () => {
  test("SCN-GOV-022-1 equal results exit 0, write nothing, and pass the version", () => {
    const { r, log } = compare({});
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(log).toContain("9.9.9 archive chg -y");
  });

  test("SCN-GOV-022-2 a difference exits 1 and names the case", () => {
    const { r } = compare({ FAKE_MUTATE: "1" });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("archive/bad-dup-added: differs in output");
  });
});
