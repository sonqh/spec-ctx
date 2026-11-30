// Test helpers. Every test project lives in a fresh temp dir. Nothing writes outside it.
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { main } from "../src/main.ts";

export const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
export const BASE_FIXTURE = join(REPO, "tests/fixtures/ctx-repo");
export const PARITY_FIXTURE = join(REPO, "tests/fixtures/parity-repo");
export const NO_ID_FIXTURE = join(REPO, "tests/fixtures/no-id-repo");
export const KEBAB_FIXTURE = join(REPO, "tests/fixtures/kebab-repo");
export const DUP_KEY_FIXTURE = join(REPO, "tests/fixtures/dup-key-repo");
/** REQ-CLI-007 a stand-in OpenSpec command that reports a complete plan, so status never reaches the network (030/D4). */
export const OPENSPEC_STUB = "sh " + JSON.stringify(join(REPO, "tests/fixtures/openspec-stub.sh"));

/**
 * REQ-GOV-012 REQ-GOV-013 a recording `npx` in a fresh temp dir (053/D3). It appends its arguments to a log and exits 1,
 * so a call that should not happen fails fast with no download. `path` puts the dir first on the PATH it gets.
 */
export function recordingNpx(): { dir: string; calls: () => string[]; path: (old?: string) => string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "specctx-npx-"));
  const log = join(dir, "calls.log");
  writeFileSync(join(dir, "npx"), `#!/bin/sh\nprintf '%s\\n' "$*" >> ${JSON.stringify(log)}\nexit 1\n`);
  chmodSync(join(dir, "npx"), 0o755);
  return {
    dir,
    calls: () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []),
    path: (old = process.env.PATH ?? "") => (old ? `${dir}:${old}` : dir),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

/** Tag text built at run time, so the index of this repo does not read test data as tags. */
export const TAG = "// " + "REQ-";
export const COVERS = "Cov" + "ers: ";

/** REQ-GOV-012 REQ-GOV-013 a copy of the environment without SPECCTX_RERUN and without every GIT_ variable, so a spawned run also passes inside a git hook. */
export function cleanEnv(extra: Record<string, string> = {}): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && k !== "SPECCTX_RERUN" && !k.startsWith("GIT_")) env[k] = v;
  return { ...env, SPECCTX_JOURNAL: "0", ...extra };
}

export interface Run {
  code: number;
  out: string;
  err: string;
}

/** The planning files that next needs before it looks at the tasks. A change with only tasks.md stays in the plan state (075/D9). */
export function planFiles(p: { write(rel: string, text: string): void }, change: string): void {
  const dir = `openspec/changes/${change}`;
  p.write(`${dir}/proposal.md`, "## Why\n\nA test change.\n");
  p.write(`${dir}/design.md`, "# Design\n");
  p.write(`${dir}/specs/notes/spec.md`, "# notes\n");
}

export class Project {
  readonly root: string;
  /** The value of npm_command during `run`. null removes it, so a test run through npx does not change init (043/D3). */
  npmCommand: string | null = null;
  private tmp: string;
  constructor(from: string | null = BASE_FIXTURE) {
    this.tmp = mkdtempSync(join(tmpdir(), "specctx-test-"));
    this.root = join(this.tmp, "repo");
    if (from) cpSync(from, this.root, { recursive: true });
    else mkdirSync(this.root);
  }
  path(rel: string): string {
    return join(this.root, rel);
  }
  write(rel: string, text: string): void {
    const p = this.path(rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, text);
  }
  append(rel: string, text: string): void {
    this.write(rel, this.read(rel) + text);
  }
  read(rel: string): string {
    return readFileSync(this.path(rel), "utf8");
  }
  /** Move the mtime forward so the stale check sees the edit on any filesystem. */
  touchForward(rel: string, ms = 5000): void {
    const st = statSync(this.path(rel));
    utimesSync(this.path(rel), st.atime, new Date(st.mtimeMs + ms));
  }
  async run(...args: string[]): Promise<Run> {
    return this.runIn(this.root, ...args);
  }
  async runIn(cwd: string, ...args: string[]): Promise<Run> {
    let out = "";
    let err = "";
    // init detects the OpenSpec version with npx (022/D3). Tests never hit the network, so the default
    // command stands in when a test did not set SPECCTX_OPENSPEC itself.
    // status runs the decision of next, so it gets the stand-in OpenSpec command (030/D4).
    const stub = (args[0] === "init" || args[0] === "status") && process.env.SPECCTX_OPENSPEC === undefined;
    if (stub) process.env.SPECCTX_OPENSPEC = args[0] === "init" ? "npx -y @fission-ai/openspec@latest" : OPENSPEC_STUB;
    const npmBefore = process.env.npm_command;
    if (this.npmCommand === null) delete process.env.npm_command;
    else process.env.npm_command = this.npmCommand;
    try {
      const code = await main(args, { cwd, out: (s) => (out += s), err: (s) => (err += s) });
      return { code, out, err };
    } finally {
      if (stub) delete process.env.SPECCTX_OPENSPEC;
      if (npmBefore === undefined) delete process.env.npm_command;
      else process.env.npm_command = npmBefore;
    }
  }
  async build(): Promise<any> {
    const r = await this.run("build");
    if (r.code !== 0) throw new Error(`build failed: ${r.err}`);
    return JSON.parse(this.read(".ctx/index.json"));
  }
  /** Every file under the root with its bytes, for a byte-for-byte tree compare. */
  snapshot(): Map<string, string> {
    const out = new Map<string, string>();
    const walk = (abs: string, rel: string): void => {
      for (const n of readdirSync(abs).sort()) {
        const p = join(abs, n);
        const r = rel ? `${rel}/${n}` : n;
        if (statSync(p).isDirectory()) walk(p, r);
        else out.set(r, readFileSync(p).toString("base64"));
      }
    };
    walk(this.root, "");
    return out;
  }
  cleanup(): void {
    rmSync(this.tmp, { recursive: true, force: true });
  }
}
