#!/usr/bin/env node
// REQ-IDX-017 090/D6 the index build time of this repository, the engine at a base commit against the working tree.
// Usage: node scripts/build-time.mjs --base <ref> [--runs 10] [--max 1.10]
// It builds the base engine in a temp git worktree, then runs `build` of each engine in turn on this repository, so
// machine noise falls on both. It prints both medians and the ratio, and exits 1 when the ratio passes --max.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : dflt;
};
const base = opt("base", null);
const runs = Number(opt("runs", "10"));
const max = Number(opt("max", "1.10"));
if (!base || !Number.isInteger(runs) || runs < 1 || !(max > 0)) {
  console.error("usage: node scripts/build-time.mjs --base <ref> [--runs 10] [--max 1.10]");
  process.exit(2);
}

const root = resolve(new URL("..", import.meta.url).pathname);
const newCli = join(root, "dist/cli.js");
if (!existsSync(newCli)) {
  console.error("dist/cli.js is missing. Run bun run build first.");
  process.exit(2);
}

const tmp = mkdtempSync(join(tmpdir(), "specctx-buildtime-"));
const wt = join(tmp, "base");
const git = (...a) => execFileSync("git", a, { cwd: root, stdio: ["ignore", "pipe", "pipe"] }).toString();
try {
  git("worktree", "add", "--detach", wt, base);
  symlinkSync(join(root, "node_modules"), join(wt, "node_modules"), "dir");
  const b = spawnSync("bun", ["run", "build"], { cwd: wt, stdio: ["ignore", "ignore", "pipe"] });
  if (b.status !== 0) throw new Error(`base build failed: ${b.stderr}`);
  const oldCli = join(wt, "dist/cli.js");

  const time = (cli) => {
    const t0 = process.hrtime.bigint();
    const r = spawnSync(process.execPath, [cli, "build"], { cwd: root, stdio: ["ignore", "ignore", "pipe"] });
    if (r.status !== 0) throw new Error(`build failed with ${cli}: ${r.stderr}`);
    return Number(process.hrtime.bigint() - t0) / 1e6;
  };
  // one warm run each, not counted
  time(oldCli);
  time(newCli);
  const before = [];
  const after = [];
  for (let i = 0; i < runs; i++) {
    before.push(time(oldCli));
    after.push(time(newCli));
  }
  const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  };
  const mb = median(before);
  const ma = median(after);
  const ratio = ma / mb;
  console.log(`base ${base}: median ${mb.toFixed(0)} ms over ${runs} runs`);
  console.log(`working tree: median ${ma.toFixed(0)} ms over ${runs} runs`);
  console.log(`ratio ${ratio.toFixed(3)}, limit ${max}`);
  process.exitCode = ratio <= max ? 0 : 1;
} finally {
  try {
    git("worktree", "remove", "--force", wt);
  } catch {
    // the temp dir goes below
  }
  rmSync(tmp, { recursive: true, force: true });
  // the newest index must come from the working tree engine
  spawnSync(process.execPath, [newCli, "build"], { cwd: root, stdio: "ignore" });
}
