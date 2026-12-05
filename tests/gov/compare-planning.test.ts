// Covers: REQ-GOV-022, SCN-GOV-022-1, SCN-GOV-022-2
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/record-planning-goldens.mjs");
const FIX = join(REPO, "tests/fixtures/planning");
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

/** A fake upstream. It rebuilds the tree, the error, and the status that the stored expected.json holds for SPECCTX_UPSTREAM_CASE. */
function fake(): { cmd: string; log: string } {
  tmp = mkdtempSync(join(tmpdir(), "compare-planning-"));
  const script = join(tmp, "fake.mjs");
  const log = join(tmp, "log.txt");
  writeFileSync(script, `import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const name = process.env.SPECCTX_UPSTREAM_CASE;
appendFileSync(${JSON.stringify(log)}, process.env.SPECCTX_UPSTREAM_VERSION + " " + process.argv.slice(2).join(" ") + "\\n");
const want = JSON.parse(readFileSync(join(${JSON.stringify(FIX)}, name, "expected.json"), "utf8"));
const error = want.error.split("<root>").join(process.cwd());
if (want.kind === "new") {
  rmSync("openspec", { recursive: true, force: true });
  mkdirSync("openspec", { recursive: true });
  for (const [f, text] of Object.entries(want.tree)) {
    if (text === null) mkdirSync(join("openspec", f), { recursive: true });
    else writeFileSync(join("openspec", f), text.split("DATE").join("2026-01-01"));
  }
  if (process.env.FAKE_MUTATE && name === "new-ok") writeFileSync("openspec/extra.md", "x");
  if (error) console.error("Error: " + error);
} else if (want.exit !== 0) {
  console.log(JSON.stringify({ status: [{ message: error }] }));
} else {
  const { artifacts, nextSteps, isPlanningComplete } = want;
  console.log(JSON.stringify({ isPlanningComplete: process.env.FAKE_MUTATE && name === "status-proposal" ? !isPlanningComplete : isPlanningComplete, nextSteps, artifacts }));
}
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

describe("planning recorder compare mode", () => {
  test("SCN-GOV-022-1 equal results exit 0, write nothing, and pass the version", () => {
    const { r, log } = compare({});
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(log).toContain("9.9.9 new change -- chg");
    expect(log).toContain("9.9.9 status --change chg --json");
  });

  test("SCN-GOV-022-2 a difference exits 1 and names the case", () => {
    const { r } = compare({ FAKE_MUTATE: "1" });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("planning/new-ok: differs in tree");
    expect(r.stdout).toContain("planning/status-proposal: differs in isPlanningComplete");
  });
});
