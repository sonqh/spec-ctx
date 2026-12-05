// Covers: REQ-GOV-022, SCN-GOV-022-1, SCN-GOV-022-2
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/record-validate-goldens.mjs");
const FIX = join(REPO, "tests/fixtures/validate");
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

/** A fake upstream. It answers from the expected.json of the working directory and logs the version it got. */
function fake(): { cmd: string; log: string } {
  tmp = mkdtempSync(join(tmpdir(), "compare-validate-"));
  const script = join(tmp, "fake.mjs");
  const log = join(tmp, "log.txt");
  writeFileSync(script, `import { appendFileSync, readFileSync } from "node:fs";
appendFileSync(${JSON.stringify(log)}, process.env.SPECCTX_UPSTREAM_VERSION + " " + process.argv.slice(2).join(" ") + "\\n");
const { openspec, exit, ...out } = JSON.parse(readFileSync("expected.json", "utf8"));
if (process.env.FAKE_MUTATE && process.cwd().endsWith("/change-ok")) out.items[0].valid = !out.items[0].valid;
console.log(JSON.stringify({ ...out }));
process.exit(exit);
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

describe("validate recorder compare mode", () => {
  test("SCN-GOV-022-1 equal results exit 0, write nothing, and pass the version", () => {
    const { r, log } = compare({});
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(log).toContain("9.9.9 validate --all --strict --json --no-interactive");
  });

  test("SCN-GOV-022-2 a difference exits 1 and names the case", () => {
    const { r } = compare({ FAKE_MUTATE: "1" });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("validate/change-ok");
  });
});
