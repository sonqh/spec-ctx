// Covers: REQ-GOV-012
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { cleanEnv, recordingNpx, REPO } from "../helpers.ts";
import { BEGIN, END, guide, markedBlock, NPX } from "./guide.ts";

const SPAWN_MS = 45_000;
const TEST_MS = 60_000;

// The `context` commands of the block, and the text that the output of each must hold. A new `context` line in the block is one entry here.
const CONTEXT_CHECKS = [
  { command: "context free-delivery/1.1", has: ["REQ-ORD-002", "SCN-ORD-002-1", "src/delivery.ts"] },
  { command: "context src/delivery.ts", has: ["REQ-ORD-002"] },
];

/** The block with the local CLI, and an echo line before each `context` command so the test can split the output. */
function localScript(): string {
  const cli = `node ${join(REPO, "dist/cli.js")}`;
  return markedBlock()
    .split("\n")
    .map((l) => {
      const m = l.match(/^npx -y spec-ctx (context \S+)/);
      const line = l.split(NPX).join(cli);
      return m ? `echo '@@ ${m[1]}'\n${line}` : line;
    })
    .join("\n");
}

function sectionAfterEnd(): string[] {
  const rest = guide.slice(guide.indexOf(END) + END.length).split("\n");
  const stop = rest.findIndex((l) => l.startsWith("## "));
  return stop < 0 ? rest : rest.slice(0, stop);
}

interface Result {
  shell: string;
  code: number;
  out: string;
  err: string;
}

function shells(): string[] {
  const onPath = spawnSync("sh", ["-c", "command -v bash"], { encoding: "utf8" }).stdout.trim();
  const list = [onPath || "bash"];
  // macOS keeps bash 3.2 in /bin/bash. Run the block under it too when it is another file.
  if (existsSync("/bin/bash") && (!onPath || realpathSync("/bin/bash") !== realpathSync(onPath))) list.push("/bin/bash");
  return list;
}

const results: Result[] = [];
let work = "";
const npx = recordingNpx();

describe("the try-it block of the guide", () => {
  beforeAll(() => {
    work = mkdtempSync(join(tmpdir(), "specctx-readme-"));
    const script = localScript();
    for (const [i, shell] of shells().entries()) {
      const dir = join(work, `run${i}`);
      spawnSync("mkdir", ["-p", dir]);
      const file = join(work, `block${i}.sh`);
      writeFileSync(file, script);
      // 053/D3 a recording npx first on the PATH proves that the block runs no npx. The block needs no OpenSpec program.
      const env = cleanEnv({ TMPDIR: work, NODE_DISABLE_COMPILE_CACHE: "1" });
      env.PATH = npx.path(env.PATH);
      const r = spawnSync(shell, [file], { cwd: dir, env, encoding: "utf8", timeout: SPAWN_MS });
      results.push({ shell, code: r.status ?? -1, out: r.stdout ?? "", err: r.stderr ?? "" });
    }
  }, 120_000);
  afterAll(() => {
    if (work) rmSync(work, { recursive: true, force: true });
    npx.cleanup();
  });

  test("SCN-GOV-012-1 the block exits 0 under each bash, runs retrieval only, and context shows the requirement, its scenario, and src/delivery.ts", () => {
    expect(markedBlock()).toContain(NPX);
    expect(markedBlock()).toContain("sed -i.bak");
    // retrieval only: the block runs no task, status, or handoff command
    for (const loop of ["task start", "task done", "task next", "handoff", "status"]) expect(markedBlock(), loop).not.toContain(`spec-ctx ${loop}`);
    for (const r of ["query", "bundle", "context"]) expect(markedBlock(), r).toContain(`spec-ctx ${r} `);
    expect(results.length).toBeGreaterThanOrEqual(1);
    for (const r of results) {
      expect(r.code, `${r.shell}: ${r.err}`).toBe(0);
      const lines = r.out.split("\n");
      for (const c of CONTEXT_CHECKS) {
        const at = lines.indexOf(`@@ ${c.command}`);
        expect(at, `${r.shell}: ${c.command}`).toBeGreaterThan(-1);
        const next = lines.findIndex((l, i) => i > at && l.startsWith("@@ "));
        const part = lines.slice(at + 1, next < 0 ? undefined : next);
        for (const w of c.has) expect(part.some((l) => l.includes(w)), `${r.shell}: ${c.command} holds ${w}`).toBe(true);
      }
    }
  }, TEST_MS);

  test("SCN-GOV-012-5 no line of the block is a comment, because zsh runs a pasted one as a command", () => {
    // the text of each file sits between `<<'MD'` and `MD`, and its headings are no comments
    const commands = markedBlock().replace(/<<'MD'\n[\s\S]*?\nMD(?=\n)/g, "");
    expect(commands).toContain("adopt");
    expect(commands.split("\n").filter((l) => /(^|\s)#/.test(l))).toEqual([]);
  });

  test("SCN-GOV-012-2 the guide holds the heading and the markers once each", () => {
    expect(guide.split("\n")).toContain("## Try it on a toy project");
    expect(guide.split(BEGIN)).toHaveLength(2);
    expect(guide.split(END)).toHaveLength(2);
    expect(guide.indexOf(BEGIN)).toBeLessThan(guide.indexOf(END));
    // the marked block sits inside that section
    expect(guide.indexOf(BEGIN)).toBeGreaterThan(guide.indexOf("## Try it on a toy project"));
  }, TEST_MS);

  test("SCN-GOV-012-3 two notes follow the block: what context shows, and the loop pointer", () => {
    const after = sectionAfterEnd();
    expect(after.some((l) => ["`context free-delivery/1.1`", "the rule", "the code and the test"].every((w) => l.includes(w)))).toBe(true);
    // only `task start` prints the footer with the share of the spec text, and the block does not run it
    expect(after.join("\n")).not.toContain("100 percent");
    expect(after.some((l) => l.includes("no loop command") && l.includes("## The specctx-run skill") && l.includes("docs/reference.md"))).toBe(true);
  }, TEST_MS);

  test("SCN-GOV-012-4 the block makes no npx call in the test", () => {
    expect(npx.calls()).toEqual([]);
  });
});
