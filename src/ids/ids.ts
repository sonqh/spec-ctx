// REQ-IDS-001 REQ-IDS-002 REQ-IDS-003 REQ-IDS-004 REQ-IDS-008 ID allocation and retirement.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UsageExit } from "../cli/errors.ts";
import type { Config } from "../config.ts";
import { cloneIds } from "../git/refs.ts";
import { canon } from "../index/canonical.ts";
import { changeKey, resolveChange } from "../index/scan.ts";
import type { Entry } from "../index/types.ts";
import { today } from "../util/time.ts";
import { adrId, ANY, CAP, NUM, reqId, scnId, SUB } from "./grammar.ts";

export const RETIRED_FILE = "decisions/retired-ids.md";
const ANY_ID = new RegExp(`\\b(${ANY})\\b`, "g");
const CODE = new RegExp(`^${CAP}$`);
const CODE_AND_NUMBER = new RegExp(`^(${CAP})-\\d+$`);
const FOR_REQ = reqId(`(${CAP})`, `(${NUM})`);

export function retiredAll(root: string): Set<string> {
  const p = join(root, RETIRED_FILE);
  if (!existsSync(p)) return new Set();
  // the retired ID is the first ID of a line. A reason may name a live replacement ID.
  const out = new Set<string>();
  for (const line of readFileSync(p, "utf8").split("\n")) {
    const m = new RegExp(ANY_ID.source).exec(line);
    if (m) out.add(m[1]!);
  }
  return out;
}

const pad = (n: number, w = 3): string => String(n).padStart(w, "0");

export interface NewOpts {
  kind: string;
  cap?: string;
  forReq?: string;
  count: number;
  /** REQ-IDS-008 takes one line, with no line end, for each part of the clone that git could not read (094/D3). */
  warn?: (line: string) => void;
}

/** Next unused IDs. Next is one more than the highest number among all index entries, retired IDs, and the IDs of the clone. */
export function newIds(root: string, cfg: Config, entries: Entry[], o: NewOpts): string[] {
  const kind = o.kind.toUpperCase();
  if (!Number.isInteger(o.count) || o.count < 1) throw new UsageExit("--count needs an integer of 1 or more");
  const known = [...entries.map((e) => e.id), ...retiredAll(root)];
  const next = (re: RegExp): number => {
    // REQ-IDS-008 REQ, SCN, and ADR also count the rest of the clone. A DEC number belongs to one change.
    const elsewhere = kind === "DEC" ? [] : cloneIds(root, cfg, o.warn ?? (() => {}));
    let max = 0;
    for (const id of [...known, ...elsewhere]) {
      const m = re.exec(id);
      if (m) max = Math.max(max, Number(m[1]));
    }
    return max + 1;
  };
  const checkCap = (cap: string | undefined): string => {
    if (!cap) throw new UsageExit(`id new ${kind} needs a capability code`);
    // REQ-IDS-005 a code with a number is a scenario number typed in the code slot (038/D4)
    const num = CODE_AND_NUMBER.exec(cap);
    if (num) throw new UsageExit(`the capability code ${cap} holds a number. ${kind === "SCN" ? `Use id new SCN ${num[1]} --for REQ-${num[1]}-<NNN>.` : `Use id new ${kind} ${num[1]}.`}`);
    if (!CODE.test(cap)) throw new UsageExit(`the capability code ${cap} must be 2 to 6 upper case letters`);
    // REQ-IDS-001 an empty caps list accepts any code. A non-empty list must hold the code.
    if (cfg.ids.caps.length && !cfg.ids.caps.includes(cap)) {
      throw new UsageExit(`unknown-cap ${cap}. Configured codes: ${cfg.ids.caps.join(", ")}. Add "${cap}" to caps under [ids] in spec-ctx.toml.`);
    }
    return cap;
  };
  const seq = (start: number, fmt: (n: number) => string): string[] =>
    Array.from({ length: o.count }, (_, i) => fmt(start + i));
  // REQ-IDS-004 a REQ or SCN ID goes into a header, so it takes the configured form (027/D5)
  const form = (ids: string[]): string[] => (cfg.ids.brackets ? ids.map((id) => `[${id}]`) : ids);
  switch (kind) {
    case "REQ": {
      const cap = checkCap(o.cap);
      const start = next(new RegExp(`^${reqId(cap, `(${NUM})`)}$`));
      if (start + o.count - 1 > 999) throw new UsageExit(`no free REQ number for ${cap}`);
      return form(seq(start, (n) => `REQ-${cap}-${pad(n)}`));
    }
    case "SCN": {
      const cap = checkCap(o.cap);
      if (!o.forReq) throw new UsageExit("id new SCN needs --for <REQ-ID>");
      // REQ-IDS-004 --for takes the bare or the bracketed form
      const m = new RegExp(`^(?:${FOR_REQ}|\\[${FOR_REQ}\\])$`).exec(o.forReq);
      const forCap = m?.[1] ?? m?.[3];
      const forNum = m?.[2] ?? m?.[4];
      if (!m || forCap !== cap) throw new UsageExit(`--for ${o.forReq} is not a REQ ID of ${cap}`);
      const start = next(new RegExp(`^${scnId(cap, forNum, `(${SUB})`)}$`));
      return form(seq(start, (n) => `SCN-${cap}-${forNum}-${n}`));
    }
    case "ADR": {
      const start = next(new RegExp(`^${adrId(`(${NUM})`)}$`));
      if (start + o.count - 1 > 999) throw new UsageExit("no free ADR number");
      return seq(start, (n) => `ADR-${pad(n)}`);
    }
    case "DEC": {
      // REQ-IDX-005 a design decision ID is <change key>/D<n>. The CAP argument names the change by key or folder.
      if (!o.cap) throw new UsageExit("id new DEC needs a change name or key");
      const folder = resolveChange(entries, o.cap);
      if (folder === undefined) throw new UsageExit(`no change with the key ${changeKey(o.cap)}`);
      const num = changeKey(folder);
      const start = next(new RegExp(`^${num.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/D(\\d+)$`));
      return seq(start, (n) => `${num}/D${n}`);
    }
  }
  throw new UsageExit(`id new needs REQ, SCN, ADR, or DEC, not ${o.kind}`);
}

/** Append a row to decisions/retired-ids.md. A canonical ID is still in use and stays. */
export function retire(root: string, entries: Entry[], id: string, reason: string): string {
  if (!new RegExp(`^(${ANY})$`).test(id)) throw new UsageExit(`${id} is not a REQ, SCN, or ADR ID`);
  if (!reason.trim()) throw new UsageExit("id retire needs a reason");
  // an archived copy is history. Only a copy in openspec/specs/ or an active change keeps the ID in use.
  const live = canon(entries).get(id);
  if (live && live.status !== "archived") throw new UsageExit(`${id} is still in use at ${live.file}:${live.line}`);
  if (retiredAll(root).has(id)) throw new UsageExit(`${id} is already retired`);
  const p = join(root, RETIRED_FILE);
  let text = existsSync(p) ? readFileSync(p, "utf8") : "";
  if (!/^\| ID \| Date \| Reason \|$/m.test(text)) {
    if (!text.trim()) text = "# Retired IDs\n\nIDs that were removed. Never reuse them.\n";
    text = text.replace(/\n*$/, "\n\n") + "| ID | Date | Reason |\n| --- | --- | --- |\n";
  } else if (!text.endsWith("\n")) text += "\n";
  const row = `| ${id} | ${today()} | ${reason.trim().replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ")} |`;
  mkdirSync(join(root, "decisions"), { recursive: true });
  writeFileSync(p, text + row + "\n");
  rmSync(join(root, ".ctx/index.json"), { force: true });
  return row;
}
