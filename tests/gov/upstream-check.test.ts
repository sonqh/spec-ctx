// Covers: REQ-GOV-023, SCN-GOV-023-1, SCN-GOV-023-2, SCN-GOV-023-3
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/upstream-check.mjs");
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

/** A fake upstream. It logs its arguments and the working directory. FAKE_REJECT makes a `validate --all` call fail with a message that names a spec file. */
function run(extra: Record<string, string>) {
  tmp = mkdtempSync(join(tmpdir(), "upstream-check-test-"));
  const script = join(tmp, "fake.mjs");
  const log = join(tmp, "log.txt");
  const work = join(tmp, "work");
  mkdirSync(work);
  writeFileSync(script, `import { appendFileSync } from "node:fs";
appendFileSync(${JSON.stringify(log)}, process.env.SPECCTX_UPSTREAM_VERSION + " " + process.argv.slice(2).join(" ") + "\\n");
if (process.env.FAKE_REJECT && process.argv.includes("--all")) { console.log("openspec/specs/user-auth/spec.md: bad header"); process.exit(1); }
`);
  const r = spawnSync("node", [SCRIPT, "--version", "9.9.9"], {
    encoding: "utf8",
    env: cleanEnv({ PATH: process.env.PATH ?? "", TMPDIR: work, SPECCTX_UPSTREAM_CMD: `${process.execPath} ${script}`, ...extra }),
  });
  return { r, calls: readFileSync(log, "utf8").split("\n").filter(Boolean), left: readdirSync(work) };
}

describe("upstream-check", () => {
  test("SCN-GOV-023-1 upstream accepts the trees", () => {
    const { r, calls, left } = run({});
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(calls.every((c) => c.startsWith("9.9.9 "))).toBe(true);
    // adopt of three fixtures, and one archive each in no-id-repo and kinds-contract
    expect(calls.filter((c) => c.endsWith("validate --all --strict --no-interactive")).length).toBe(5);
    expect(calls.some((c) => c.includes("status --change chg --json"))).toBe(true);
    expect(calls.some((c) => c.includes("validate tpl --type change --strict"))).toBe(true);
    expect(left).toEqual([]);
  });

  test("SCN-GOV-023-2 upstream rejects a tree and the file is named", () => {
    const { r, left } = run({ FAKE_REJECT: "1" });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("openspec/specs/user-auth/spec.md: bad header");
    expect(left).toEqual([]);
  });

  test("SCN-GOV-023-3 a fresh change gets status only", () => {
    const { calls } = run({});
    const fresh = calls.filter((c) => c.includes("chg"));
    expect(fresh.length).toBe(1);
    expect(fresh[0]).toContain("status --change chg");
    expect(calls.filter((c) => c.startsWith("9.9.9 validate chg")).length).toBe(0);
  });

  test("usage error without --version", () => {
    const r = spawnSync("node", [SCRIPT], { encoding: "utf8", env: cleanEnv({ PATH: process.env.PATH ?? "" }) });
    expect(r.status).toBe(2);
  });
});
