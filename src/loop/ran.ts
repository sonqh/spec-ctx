// REQ-LEARN-003 the records of the skills that `next` asked for, one file each (ADR-017, 096/D1).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UsageExit } from "../cli/errors.ts";
import { oneLine } from "../handoff/questions.ts";
import { changeKey } from "../index/scan.ts";
import { sha256 } from "../util/hash.ts";
import { dumps } from "../util/json.ts";
import { cmpStr } from "../util/pystr.ts";
import { isoNow } from "../util/time.ts";

export const RAN_DIR = ".ctx/ran";

/** Takes one line for each file that is no record of a skill. */
export type Warn = (line: string) => void;

export type Moment = "plan" | "review";

/** REQ-LEARN-003 the record of one run of a skill. */
export interface Ran {
  at: string;
  /** the change folder. The folder of the file holds only the number, which a later change can take again. */
  change: string;
  moment: Moment;
  name: string;
  result: string;
}

/** A record as read. `path` says where it is, and it does not go into the file. */
export type Stored = Ran & { path: string };

/** REQ-LEARN-003 write the record of a skill for one change. An empty result exits 2, and no file is replaced. */
export function writeRan(root: string, change: string, r: Omit<Ran, "at" | "change">): Stored {
  const result = oneLine(r.result);
  if (!result) throw new UsageExit("the result must not be empty");
  const v: Ran = { at: isoNow(), change, moment: r.moment, name: r.name, result };
  const dir = `${RAN_DIR}/${changeKey(change)}`;
  mkdirSync(join(root, dir), { recursive: true });
  for (let salt = 0; ; salt++) {
    // two equal calls in one millisecond get two keys
    const key = sha256([v.at, change, `${v.moment} ${v.name}`, v.result, ...(salt ? [String(salt)] : [])].join("\n")).slice(0, 6);
    const path = `${dir}/${v.moment}-${key}.json`;
    try {
      writeFileSync(join(root, path), dumps(v) + "\n", { flag: "wx" });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "EEXIST") continue;
      throw e;
    }
    return { ...v, path };
  }
}

function readObject(root: string, path: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(readFileSync(join(root, path), "utf8"));
    return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isRan = (v: Record<string, unknown>): boolean => isText(v.at) && isText(v.change) && (v.moment === "plan" || v.moment === "review") && isText(v.name) && isText(v.result);

/** REQ-LEARN-003 the records of the skills of one change, oldest first. A damaged file gives one line. */
export function readRan(root: string, change: string, warn: Warn): Stored[] {
  const dir = `${RAN_DIR}/${changeKey(change)}`;
  if (!existsSync(join(root, dir))) return [];
  const out: Stored[] = [];
  for (const n of readdirSync(join(root, dir)).filter((x) => x.endsWith(".json"))) {
    const path = `${dir}/${n}`;
    const v = readObject(root, path);
    if (!/^(?:plan|review)-[0-9a-f]{6}\.json$/.test(n) || !v || !isRan(v)) warn(`${path} does not hold the record of a skill`);
    else if (v.change === change) out.push({ ...(v as unknown as Ran), path });
  }
  return out.sort((a, b) => cmpStr(a.at, b.at) || cmpStr(a.path, b.path));
}
