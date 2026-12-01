// Covers: REQ-GOV-022, SCN-GOV-022-1, SCN-GOV-022-2, SCN-GOV-022-3
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { cleanEnv, REPO } from "../helpers.ts";

const SCRIPT = join(REPO, "scripts/record-replay-goldens.mjs");
const FIX = join(REPO, "tests/fixtures/archive-replay");
const RECORDERS = ["validate", "archive", "planning", "replay"].map((n) => join(REPO, `scripts/record-${n}-goldens.mjs`));
let tmp = "";
afterEach(() => tmp && rmSync(tmp, { recursive: true, force: true }));

/** A fake upstream. It writes the stored `after` bytes of the case in SPECCTX_UPSTREAM_CASE. FAKE_BAD names a case that gets wrong bytes. */
function fake(): { cmd: string; log: string } {
  tmp = mkdtempSync(join(tmpdir(), "compare-replay-"));
  const script = join(tmp, "fake.mjs");
  const log = join(tmp, "log.txt");
  writeFileSync(script, `import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const name = process.env.SPECCTX_UPSTREAM_CASE;
appendFileSync(${JSON.stringify(log)}, process.env.SPECCTX_UPSTREAM_VERSION + " " + process.argv.slice(2).join(" ") + "\\n");
const dir = join(${JSON.stringify(FIX)}, name);
const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
const bad = process.env.FAKE_BAD === name || meta.chain;
const put = (cap, bytes) => { const f = join("openspec", "specs", cap, "spec.md"); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, bad ? Buffer.concat([bytes, Buffer.from("x")]) : bytes); };
if (meta.chain) put(meta.cap, readFileSync(join(dir, "after.md")));
else for (const cap of meta.caps) put(cap, readFileSync(join(dir, "after", cap, "spec.md")));
`);
  return { cmd: `${process.execPath} ${script}`, log };
}

const snapshot = (): string[] => readdirSync(FIX).sort().map((n) => (n.includes(".") ? readFileSync(join(FIX, n), "utf8") : readFileSync(join(FIX, n, "meta.json"), "utf8")));

function compare(extra: Record<string, string>) {
  const f = fake();
  const before = snapshot();
  const r = spawnSync("node", [SCRIPT, "--compare", "--version", "9.9.9"], { encoding: "utf8", env: cleanEnv({ PATH: process.env.PATH ?? "", SPECCTX_UPSTREAM_CMD: f.cmd, ...extra }) });
  expect(snapshot()).toEqual(before);
  return { r, log: readFileSync(f.log, "utf8") };
}

describe("replay recorder compare mode", () => {
  test("SCN-GOV-022-1 a known difference gives no line and nothing is written", () => {
    // every chain differs here, and each chain is a known difference
    const { r, log } = compare({});
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(log).toContain("9.9.9 archive");
  });

  test("SCN-GOV-022-2 a case that differs exits 1 and names it", () => {
    const single = readdirSync(FIX).find((n) => /^\d{4}-/.test(n) && n !== "2026-11-05-057-run-journal") ?? "";
    const { r } = compare({ FAKE_BAD: single });
    expect(r.status).toBe(1);
    expect(r.stdout).toContain(`replay/${single}/`);
    expect(r.stdout).not.toContain("replay/chain-");
  });

  test("SCN-GOV-022-3 record refuses the variable, and the pin stays in the four scripts", () => {
    for (const s of RECORDERS) {
      const r = spawnSync("node", [s, "--record"], { encoding: "utf8", env: cleanEnv({ PATH: process.env.PATH ?? "", SPECCTX_UPSTREAM_CMD: "/bin/true" }) });
      expect(r.status, s).toBe(2);
      expect(r.stderr, s).toContain("compare only");
      const text = readFileSync(s, "utf8");
      expect(text, s).toContain('PINNED = "@fission-ai/openspec@2.2.0"');
      expect(text, s).toContain("upstreamCmd(version)");
      expect(text, s).not.toContain("upstreamCmd(PINNED");
    }
  });
});
