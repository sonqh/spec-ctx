// REQ-STAT-011 the label rule of change 085 for an external repo (085/D3 and D4).
// A label comes from the task text and the delta of its change. The rule reads no tag, no evidence, no index `paths` field, and no commit.
// Node APIs only (ADR-001).
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

/** 085/D4 one scan table for every external repo. The setup step writes it to spec-ctx.toml. */
export const SCAN = {
  specs: ["openspec/specs/**/*.md"],
  changes: ["openspec/changes/**/*.md"],
  decisions: ["decisions/*.md"],
  code: ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.mjs", "**/*.cjs", "**/*.vue", "**/*.py"],
  tests: ["**/test/**", "**/tests/**", "**/__tests__/**", "**/*.test.*", "**/*.spec.*"],
  ignore: ["**/node_modules/**", "**/dist/**", "**/build/**"],
};

const REQ_ID = /REQ-[A-Z0-9]+-\d+/g;
const ID_PREFIX = /^\[?REQ-[A-Z0-9]+-\d+\]?\s*/;

/** 085/D3 fold a requirement title: no ID prefix, NFC, lower case with no locale, no markup, one space. */
export function fold(title) {
  return title.replace(ID_PREFIX, "").normalize("NFC").toLowerCase().replace(/[`*_]/g, "").replace(/\s+/g, " ").trim();
}

const headerTitle = (line) => {
  const m = /^###\s+Requirement:\s*(.*)$/.exec(line);
  return m ? m[1] : null;
};

/** The main requirements by capability folder and folded title. A folder is the path under openspec/specs/. */
function mainIndex(root, entries) {
  const byCap = new Map();
  const files = new Map();
  for (const e of entries) {
    if (e.kind !== "req" || e.change !== "main") continue;
    if (!files.has(e.file)) files.set(e.file, readFileSync(join(root, e.file), "utf8").split("\n"));
    const t = headerTitle(files.get(e.file)[e.line - 1] ?? "");
    if (t === null) continue;
    const cap = dirname(e.file).replace(/^openspec\/specs\/?/, "");
    if (!byCap.has(cap)) byCap.set(cap, new Map());
    const m = byCap.get(cap);
    const k = fold(t);
    m.set(k, [...(m.get(k) ?? []), e.id]);
  }
  return byCap;
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f);
    const st = lstatSync(p);
    if (st.isSymbolicLink()) continue;
    if (st.isDirectory()) walk(p, out);
    else if (f.endsWith(".md")) out.push(p);
  }
  return out;
}

/** The delta requirement titles of a change folder, as {cap, title}. ADDED, MODIFIED, and the TO name of RENAMED. REMOVED gives none. */
function deltaHeaders(root, folder) {
  const base = join(root, folder, "specs");
  const out = [];
  for (const file of walk(base)) {
    const cap = dirname(relative(base, file)).split("\\").join("/");
    let section = "";
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const h = /^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\b/.exec(line);
      if (h) {
        section = h[1];
        continue;
      }
      if (section === "ADDED" || section === "MODIFIED") {
        const t = headerTitle(line);
        if (t !== null) out.push({ cap, title: t });
      } else if (section === "RENAMED") {
        const m = /^\s*-\s*TO:\s*`?(?:###\s+Requirement:\s*)?([^`]*?)`?\s*$/.exec(line);
        if (m) out.push({ cap, title: m[1] });
      }
    }
  }
  return out;
}

/** 085/D3 the paths that the task line names in backticks, with `./` and `:line` or `#anchor` cut. */
export function namedPaths(line) {
  const out = [];
  for (const m of line.matchAll(/`([^`\s]+)`/g)) {
    const p = m[1].replace(/^\.\//, "").replace(/[:#].*$/, "");
    if (!p || p.includes("://")) continue;
    if (p.includes("/") || /\.[A-Za-z0-9]{1,6}$/.test(p)) out.push(p);
  }
  return [...new Set(out)];
}

/**
 * The context of one root. `kindOf(file)` gives "code", "tests", or null from the scan globs of the root.
 * It reads the index entries for the main requirement IDs and the archived tasks.
 */
export function makeContext(root, entries, kindOf) {
  return {
    root,
    entries,
    kindOf,
    main: mainIndex(root, entries),
    reqIds: new Set(entries.filter((e) => e.kind === "req").map((e) => e.id)),
    deltas: new Map(),
  };
}

/** The labels of one task entry: {reqs, code, tests, dropped: {headers, paths}}. */
export function labelsOf(ctx, task) {
  const folder = dirname(task.file);
  if (!ctx.deltas.has(folder)) ctx.deltas.set(folder, deltaHeaders(ctx.root, folder));
  const line = readFileSync(join(ctx.root, task.file), "utf8").split("\n")[task.line - 1] ?? "";
  const reqs = new Set((line.match(REQ_ID) ?? []).filter((id) => ctx.reqIds.has(id)));
  let headers = 0;
  for (const { cap, title } of ctx.deltas.get(folder)) {
    const given = ID_PREFIX.exec(title);
    if (given) {
      const id = /REQ-[A-Z0-9]+-\d+/.exec(given[0])[0];
      if (ctx.reqIds.has(id)) {
        reqs.add(id);
        continue;
      }
    }
    const hit = ctx.main.get(cap)?.get(fold(title));
    if (hit && hit.length === 1) reqs.add(hit[0]);
    else headers++;
  }
  const kinds = { code: new Set(), tests: new Set() };
  let paths = 0;
  for (const p of namedPaths(line)) {
    // a path with a .. segment or a leading slash leaves the repo. A symlink is no file here.
    const inside = !p.startsWith("/") && !p.split("/").includes("..");
    const ok = inside && existsSync(join(ctx.root, p)) && lstatSync(join(ctx.root, p)).isFile();
    const k = ok ? ctx.kindOf(p) : null;
    if (k) kinds[k].add(p);
    else paths++;
  }
  return { reqs: [...reqs].sort(), code: [...kinds.code].sort(), tests: [...kinds.tests].sort(), dropped: { headers, paths } };
}

export const hasLabels = (l) => l.reqs.length + l.code.length + l.tests.length > 0;

/** REQ-STAT-016 a card reason that comes from a change delta: `delta of <key>` or `delta in change of <key>` (087/D6). */
export const isDeltaReason = (reason) => /^delta (of|in) /.test(reason);
