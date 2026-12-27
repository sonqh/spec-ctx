// REQ-IDX-001 REQ-IDX-002 REQ-IDX-004 REQ-IDX-014 REQ-IDX-029 REQ-IDX-030 REQ-IDX-031 REQ-IDX-032 build, write, and load the index.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fsNowMs, mtimeMsOf, pause, setMtimeMs } from "./clock.ts";
import { join } from "node:path";
import { underOpenspec, type Config } from "../config.ts";
import { dumps } from "../util/json.ts";
import { ensureLocalDir } from "../util/localdir.ts";
import { cmpStr, cmpTuple } from "../util/pystr.ts";
import { VERSION } from "../version.ts";
import { definingKinds, markCanonical } from "./canonical.ts";
import { splitNames } from "./names.ts";
import { indexPath, LOCAL_INDEX } from "./place.ts";
import { addStructure } from "./structure.ts";
import { linkTargets, scanMarkdown, scannedOf, scanner, scanSource, walk, type ScanFile, type Scanner } from "./scan.ts";
import type { Entry, Index, KindsKey, Problem, Scanned } from "./types.ts";

/** REQ-IDX-004 the kinds key of a config and a walk, or undefined with no declared kind, so the index of such a repo has no key (091/D9). */
export function kindsKey(cfg: Config, sc: Scanner, files: ScanFile[]): KindsKey | undefined {
  if (!cfg.ids.kinds.length) return undefined;
  return { declared: cfg.ids.kinds.map((k) => ({ ...k })), links: linkTargets(sc, files) };
}
export interface BuildOptions {
  files?: ScanFile[];
  sc?: Scanner;
  /** the clock reading taken before the walk of `files` */
  t0?: number;
  /** REQ-IDX-031 where to write the index. The place of the project when absent. */
  path?: string;
}

/** REQ-IDX-014 the most that a file mtime may pass the clock reading of a build and still count as a write in its tick. */
const TICK_MS = 50;
/** REQ-IDX-014 the most waits of 2 ms for the file clock to pass the newest mtime: 100 ms in all. */
const MAX_PAUSES = 50;

/**
 * REQ-IDX-004 build and write the index. `t0` is the clock reading taken before the walk of `files`. The index file gets
 * `t0` as its mtime, so a write in the same tick as the build, or during it, leaves a file at or after that mtime (049/D2).
 * A newest file 0 to 50 ms after `t0` makes the build wait until the file clock passes it, then take `t0` again (049/D4).
 * A file far after `t0`, such as one dated in the future, gets no wait. Only file clock readings enter this logic.
 */
export function buildIndex(root: string, cfg: Config, o: BuildOptions = {}): Index {
  const s = o.sc ?? scanner(root, cfg);
  let at = o.t0 ?? fsNowMs(root);
  const list = o.files ?? walk(s);
  // REQ-IDX-032 the record comes before the reads, so a file that changes during the build makes the index stale
  const scanned = scannedOf(root, cfg, list);
  const newest = scanned.newest_mtime_ms;
  if (newest >= at && newest - at <= TICK_MS) {
    for (let i = 0; i < MAX_PAUSES; i++) {
      at = fsNowMs(root);
      if (at > newest) break;
      pause(2);
    }
  }
  return buildOnce(root, cfg, list, s, at, o.path ?? indexPath(root), scanned);
}

function buildOnce(root: string, cfg: Config, list: ScanFile[], s: Scanner, t0: number, path: string, scanned: Scanned): Index {
  const entries: Entry[] = [];
  const problems: Problem[] = [];
  const names: Entry[] = [];
  const scnNamed = new Set<string>();
  // REQ-IDX-021 a file that a symlink takes into openspec/ defines no declared ID (091/D3)
  const links = linkTargets(s, list);
  s.kindSkip = new Set(links.filter(([, t]) => underOpenspec(t)).map(([f]) => f));
  for (const f of list) {
    if (f.kind === "md") scanMarkdown(s, f.path, entries, problems, names);
    else scanSource(s, f.path, entries, scnNamed);
  }
  addStructure(entries, list, s.changes);
  markCanonical(entries, definingKinds(cfg));
  const byId = (a: Entry, b: Entry): number => cmpTuple([a.id, a.file, a.line], [b.id, b.file, b.line]);
  entries.sort(byId);
  const uniq = new Map<string, Problem>();
  for (const p of problems) uniq.set(JSON.stringify(p), p);
  const probs = [...uniq.values()].sort((a, b) => cmpTuple(a, b));
  const data: Index = {
    engine: VERSION,
    entries,
    problems: probs,
    scanned,
    scn_named: [...scnNamed].sort(cmpStr),
  };
  if (names.length) {
    splitNames(names);
    markCanonical(names);
    data.names = names.sort(byId);
  }
  if (cfg.ids.kinds.length) data.kinds = { declared: cfg.ids.kinds.map((k) => ({ ...k })), links };
  if (path === LOCAL_INDEX) ensureLocalDir(root);
  else mkdirSync(join(root, ".ctx"), { recursive: true });
  writeFileSync(join(root, path), dumps(data) + "\n");
  setMtimeMs(join(root, path), t0);
  return data;
}

export interface Loaded {
  data: Index;
  rebuilt: boolean;
}

/** REQ-IDX-004 REQ-IDX-030 compare the stored scan record and version with a fresh stat walk. Rebuild on a mismatch. */
export function loadIndex(root: string, cfg: Config): Loaded {
  const t0 = fsNowMs(root);
  const sc = scanner(root, cfg);
  const files = walk(sc);
  const path = indexPath(root);
  const p = join(root, path);
  let data: Index | null = null;
  if (existsSync(p)) {
    try {
      data = JSON.parse(readFileSync(p, "utf8")) as Index;
    } catch {
      data = null;
    }
  }
  const fresh = scannedOf(root, cfg, files);
  const key = kindsKey(cfg, sc, files);
  if (data === null || data.engine !== VERSION || dumps(data.scanned ?? null) !== dumps(fresh)
    || fresh.newest_mtime_ms >= (mtimeMsOf(p) ?? 0)
    || dumps(data.kinds ?? null) !== dumps(key ?? null)) {
    return { data: buildIndex(root, cfg, { files, sc, t0, path }), rebuilt: true };
  }
  return { data, rebuilt: false };
}
