#!/usr/bin/env node
// REQ-CLI-016 records the replay set of archived changes under tests/fixtures/archive-replay/ from git history.
// --list    print the saved cases and exit 1 when the set is too small, lacks a kind, or passes 4 MB.
// --record  read git. Keep the smallest 30 eligible changes. Only a human runs this.
// --compare --version <v>  replay each case with upstream at that version and write nothing. SPECCTX_UPSTREAM_CMD replaces npx here only.
// --oracle  run the pinned OpenSpec 2.2.0 on each case and write known-diffs.json. Reasons stay empty for a human.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseMode, report, upstreamCmd } from "./upstream-lib.mjs";

const PINNED = "@fission-ai/openspec@2.2.0";
const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(repo, "tests", "fixtures", "archive-replay");
const ARCHIVE = "openspec/changes/archive";
const KEEP = 30;
const MIN = 20;
const MAX_BYTES = 4 * 1024 * 1024;
const KINDS = ["added", "modified", "removed", "renamed", "newcap"];
const sha = (b) => createHash("sha256").update(b).digest("hex");

const git = (...args) => {
  const r = spawnSync("git", args, { cwd: repo, encoding: "buffer", maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout : null;
};
const gitText = (...args) => git(...args)?.toString("utf8").trim() ?? null;

function walk(dir, base = dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, base));
    else out.push(p.slice(base.length + 1));
  }
  return out;
}
const sizeOf = (dir) => walk(dir).reduce((n, f) => n + statSync(join(dir, f)).size, 0);
const cases = () => (existsSync(root) ? readdirSync(root).filter((n) => statSync(join(root, n)).isDirectory()).sort() : []);

function kindsOf(delta, before) {
  const k = new Set();
  if (/^##\s+ADDED Requirements/m.test(delta)) k.add("added");
  if (/^##\s+MODIFIED Requirements/m.test(delta)) k.add("modified");
  if (/^##\s+REMOVED Requirements/m.test(delta)) k.add("removed");
  if (/^##\s+RENAMED Requirements/m.test(delta)) k.add("renamed");
  if (before === null) k.add("newcap");
  return k;
}

function list() {
  const names = cases();
  const kinds = new Set();
  let bytes = 0;
  let singles = 0;
  for (const n of names) {
    const meta = JSON.parse(readFileSync(join(root, n, "meta.json"), "utf8"));
    for (const k of meta.kinds) kinds.add(k);
    if (!meta.chain) singles++;
    bytes += sizeOf(join(root, n));
  }
  const problems = [];
  if (singles < MIN) problems.push(`only ${singles} changes, need ${MIN}`);
  for (const k of KINDS) if (!kinds.has(k)) problems.push(`no ${k} case`);
  if (bytes > MAX_BYTES) problems.push(`${bytes} bytes pass the limit of ${MAX_BYTES}`);
  console.log(`${singles} changes and ${names.length - singles} chains, ${bytes} bytes, kinds: ${[...kinds].sort().join(" ")}`);
  for (const n of names) console.log(n);
  for (const p of problems) console.error(p);
  return problems.length ? 1 : 0;
}

const shared = [];

function eligible() {
  shared.length = 0;
  const folders = (gitText("ls-tree", "--name-only", "HEAD", `${ARCHIVE}/`) ?? "").split("\n").filter(Boolean).map((p) => p.split("/").pop());
  const found = [];
  for (const d of folders) {
    const commits = (gitText("log", "--no-renames", "--diff-filter=A", "--format=%H", "--", `${ARCHIVE}/${d}/proposal.md`, `${ARCHIVE}/${d}/.openspec.yaml`) ?? "").split("\n").filter(Boolean);
    const c = commits[commits.length - 1];
    if (!c) continue;
    const parent = gitText("rev-parse", "-q", "--verify", `${c}^`);
    if (!parent) {
      shared.push({ d, c, parent: null });
      continue;
    }
    // one archive folder in the commit, so the spec diff belongs to this change
    const added = (gitText("diff", "--no-renames", "--name-only", "--diff-filter=A", parent, c, "--", `${ARCHIVE}/`) ?? "").split("\n").filter(Boolean);
    const groupSize = new Set(added.map((p) => p.split("/")[3])).size;
    if (groupSize !== 1) {
      shared.push({ d, c, parent });
      continue;
    }
    const deltaFiles = (gitText("ls-tree", "-r", "--name-only", c, `${ARCHIVE}/${d}/specs/`) ?? "").split("\n").filter((p) => p.endsWith("/spec.md"));
    if (!deltaFiles.length) continue;
    const caps = deltaFiles.map((p) => p.slice(`${ARCHIVE}/${d}/specs/`.length, -"/spec.md".length));
    const touched = (gitText("diff", "--no-renames", "--name-only", parent, c, "--", "openspec/specs/") ?? "").split("\n").filter(Boolean);
    if (touched.some((p) => !caps.includes(p.slice("openspec/specs/".length, -"/spec.md".length)))) continue;
    const files = caps.map((cap) => ({
      cap,
      before: git("show", `${parent}:openspec/specs/${cap}/spec.md`),
      delta: git("show", `${c}:${ARCHIVE}/${d}/specs/${cap}/spec.md`),
      after: git("show", `${c}:openspec/specs/${cap}/spec.md`),
    }));
    if (files.some((f) => f.delta === null || f.after === null)) continue;
    const kinds = new Set();
    for (const f of files) for (const k of kindsOf(f.delta.toString("utf8"), f.before)) kinds.add(k);
    const bytes = files.reduce((n, f) => n + (f.before?.length ?? 0) + f.delta.length + f.after.length, 0);
    found.push({ d, c, caps, files, kinds, bytes });
  }
  return found;
}

/** Changes archived in one commit with others cannot replay alone. Replay the chain of one capability in folder order. */
function chains() {
  const byCommit = new Map();
  for (const x of shared) byCommit.set(x.c, [...(byCommit.get(x.c) ?? []), x]);
  const out = [];
  for (const [c, members] of byCommit) {
    members.sort((a, b) => (a.d < b.d ? -1 : 1));
    const parent = members[0].parent;
    const perCap = new Map();
    for (const m of members) {
      const files = (gitText("ls-tree", "-r", "--name-only", c, `${ARCHIVE}/${m.d}/specs/`) ?? "").split("\n").filter((p) => p.endsWith("/spec.md"));
      for (const f of files) {
        const cap = f.slice(`${ARCHIVE}/${m.d}/specs/`.length, -"/spec.md".length);
        perCap.set(cap, [...(perCap.get(cap) ?? []), { folder: m.d, text: git("show", `${c}:${f}`) }]);
      }
    }
    for (const [cap, steps] of perCap) {
      const text = steps.map((x) => x.text.toString("utf8")).join("\n");
      if (!/^##\s+(REMOVED|RENAMED) Requirements/m.test(text)) continue;
      const before = parent ? git("show", `${parent}:openspec/specs/${cap}/spec.md`) : null;
      const after = git("show", `${c}:openspec/specs/${cap}/spec.md`);
      if (after === null) continue;
      out.push({ cap, c, steps, before, after });
    }
  }
  return out;
}

function record() {
  const all = eligible();
  const chosen = new Map();
  // the smallest case of each kind first, then the smallest of the rest
  for (const k of KINDS) {
    const hit = all.filter((x) => x.kinds.has(k)).sort((a, b) => a.bytes - b.bytes)[0];
    if (hit) chosen.set(hit.d, hit);
  }
  for (const x of [...all].sort((a, b) => a.bytes - b.bytes)) if (chosen.size < KEEP) chosen.set(x.d, x);
  rmSync(root, { recursive: true, force: true });
  for (const x of [...chosen.values()].sort((a, b) => (a.d < b.d ? -1 : 1))) {
    for (const f of x.files) {
      for (const [part, buf] of [["before", f.before], ["delta", f.delta], ["after", f.after]]) {
        if (buf === null) continue;
        mkdirSync(join(root, x.d, part, ...f.cap.split("/")), { recursive: true });
        writeFileSync(join(root, x.d, part, ...f.cap.split("/"), "spec.md"), buf);
      }
    }
    writeFileSync(join(root, x.d, "meta.json"), JSON.stringify({ change: x.d.slice(11), folder: x.d, commit: x.c, caps: x.caps, kinds: [...x.kinds].sort() }, null, 2) + "\n");
  }
  for (const ch of chains()) {
    const dir = join(root, `chain-${ch.cap}`);
    mkdirSync(dir, { recursive: true });
    ch.steps.forEach((st, i) => writeFileSync(join(dir, `step-${i + 1}.md`), st.text));
    writeFileSync(join(dir, "after.md"), ch.after);
    if (ch.before) writeFileSync(join(dir, "before.md"), ch.before);
    const kinds = new Set();
    for (const st of ch.steps) for (const k of kindsOf(st.text.toString("utf8"), ch.before)) kinds.add(k);
    writeFileSync(join(dir, "meta.json"), JSON.stringify({ chain: true, cap: ch.cap, commit: ch.c, steps: ch.steps.map((x) => x.folder), kinds: [...kinds].sort() }, null, 2) + "\n");
  }
  console.log(`${all.length} eligible, ${chosen.size} kept`);
  return 0;
}

const PROPOSAL = "## Why\n\nA replay input for the archive parity check of this repository.\n\n## What Changes\n\n- A replay.\n";

/** Replay one case with a command in a temp dir. Give the list of capabilities whose bytes differ from the git bytes. */
function replayCase(name, c) {
  const diffs = [];
  const meta = JSON.parse(readFileSync(join(root, name, "meta.json"), "utf8"));
  const tmp = mkdtempSync(join(tmpdir(), "replay-"));
  const arch = (change) => spawnSync(c.cmd, [...c.args, "archive", change, "-y"], { cwd: tmp, encoding: "utf8", env: { ...process.env, ...c.env, SPECCTX_UPSTREAM_CASE: name, OPENSPEC_TELEMETRY: "0", NO_COLOR: "1" } });
  try {
    if (meta.chain) {
      mkdirSync(join(tmp, "openspec", "specs", ...meta.cap.split("/")), { recursive: true });
      if (existsSync(join(root, name, "before.md"))) cpSync(join(root, name, "before.md"), join(tmp, "openspec", "specs", ...meta.cap.split("/"), "spec.md"));
      let status = 0;
      let said = "";
      meta.steps.forEach((folder, i) => {
        const change = folder.slice(11);
        const dir = join(tmp, "openspec", "changes", change);
        mkdirSync(join(dir, "specs", ...meta.cap.split("/")), { recursive: true });
        cpSync(join(root, name, `step-${i + 1}.md`), join(dir, "specs", ...meta.cap.split("/"), "spec.md"));
        writeFileSync(join(dir, ".openspec.yaml"), "schema: spec-driven\n");
        writeFileSync(join(dir, "proposal.md"), PROPOSAL);
        const r = arch(change);
        if (r.status !== 0 && status === 0) { status = r.status; said = (r.stdout + r.stderr).trim().split("\n").slice(0, 3).join(" | "); }
      });
      const file = join(tmp, "openspec", "specs", ...meta.cap.split("/"), "spec.md");
      const got = status === 0 && existsSync(file) ? readFileSync(file) : null;
      if (got === null || sha(got) !== sha(readFileSync(join(root, name, "after.md")))) diffs.push({ change: name, cap: meta.cap, exit: status, sha256: got === null ? null : sha(got), refusal: got === null ? said : undefined });
      return diffs;
    }
    mkdirSync(join(tmp, "openspec", "changes", meta.change), { recursive: true });
    mkdirSync(join(tmp, "openspec", "specs"), { recursive: true });
    if (existsSync(join(root, name, "before"))) cpSync(join(root, name, "before"), join(tmp, "openspec", "specs"), { recursive: true });
    cpSync(join(root, name, "delta"), join(tmp, "openspec", "changes", meta.change, "specs"), { recursive: true });
    writeFileSync(join(tmp, "openspec", "changes", meta.change, ".openspec.yaml"), "schema: spec-driven\n");
    writeFileSync(join(tmp, "openspec", "changes", meta.change, "proposal.md"), PROPOSAL);
    const r = arch(meta.change);
    for (const cap of meta.caps) {
      const file = join(tmp, "openspec", "specs", ...cap.split("/"), "spec.md");
      const got = r.status === 0 && existsSync(file) ? readFileSync(file) : null;
      const want = readFileSync(join(root, name, "after", ...cap.split("/"), "spec.md"));
      if (got === null || sha(got) !== sha(want)) {
        diffs.push({ change: name, cap, exit: r.status, sha256: got === null ? null : sha(got), refusal: got === null ? (r.stdout + r.stderr).trim().split("\n").slice(0, 3).join(" | ") : undefined });
      }
    }
    return diffs;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function oracle() {
  const diffs = [];
  const c = { cmd: "npx", args: ["-y", PINNED], env: {} };
  const names = cases();
  for (const name of names) diffs.push(...replayCase(name, c));
  const prev = existsSync(join(root, "known-diffs.json")) ? JSON.parse(readFileSync(join(root, "known-diffs.json"), "utf8")) : { entries: [] };
  const entries = diffs.map((d) => ({ change: d.change, cap: d.cap, reason: prev.entries.find((e) => e.change === d.change && e.cap === d.cap)?.reason ?? "", openspec: PINNED, exit: d.exit, sha256: d.sha256, refusal: d.refusal }));
  writeFileSync(join(root, "known-diffs.json"), JSON.stringify({ openspec: PINNED, entries }, null, 2) + "\n");
  console.log(`${names.length} cases, ${diffs.length} differ from the git bytes`);
  return 0;
}

// REQ-GOV-022 compare mode: replay each case with upstream at one version. A case of known-diffs.json gives no line. Nothing is written.
function compare(version) {
  const c = upstreamCmd(version);
  const known = existsSync(join(root, "known-diffs.json")) ? JSON.parse(readFileSync(join(root, "known-diffs.json"), "utf8")).entries : [];
  const lines = [];
  for (const name of cases()) {
    for (const d of replayCase(name, c)) {
      if (known.some((e) => e.change === d.change && e.cap === d.cap)) continue;
      lines.push(`replay/${d.change}/${d.cap}: bytes differ from git (exit ${d.exit})`);
    }
  }
  return report(lines);
}

let parsed;
try {
  parsed = parseMode(process.argv.slice(2));
} catch (e) {
  console.error(`usage: record-replay-goldens.mjs --list | --record | --oracle | --compare --version <v> (${e.message})`);
  process.exit(e.exitCode ?? 2);
}
const mode = `--${parsed.mode}`;
if (mode === "--list") process.exit(list());
if (mode === "--record") process.exit(record());
if (mode === "--oracle") process.exit(oracle());
if (mode === "--compare") process.exit(compare(parsed.version));
