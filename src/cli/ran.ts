// REQ-LEARN-003 the command that records a skill of `[skills]` (ADR-017).
import type { Config } from "../config.ts";
import { matchesChange } from "../index/scan.ts";
import { activeFolders, decideNext, ranCommand } from "../loop/next.ts";
import { writeRan } from "../loop/ran.ts";
import type { Io } from "../main.ts";
import { runCommand } from "../runcmd.ts";
import { dumps } from "../util/json.ts";
import type { Parsed } from "./args.ts";
import { UsageExit } from "./errors.ts";

export interface RanCtx {
  root: string;
  cfg: Config;
  p: Parsed;
  io: Io;
  json: boolean;
}

/** REQ-LEARN-003 the record of the skill that `next` asks for now. The step rules live in `next` (096/D2). */
export async function runRan(c: RanCtx): Promise<number> {
  const [name, ...words] = c.p.positional;
  if (name === undefined) throw new UsageExit("ran needs the name of a skill");
  const result = words.join(" ");
  if (!result.trim()) throw new UsageExit("the result must not be empty");
  const want = c.p.flags.change as string | undefined;
  if (want !== undefined && !activeFolders(c.root).some((f) => matchesChange(f, want))) throw new UsageExit(`no active change ${want}`);
  const { loadIndex } = await import("../index/build.ts");
  const { data, rebuilt } = loadIndex(c.root, c.cfg);
  if (rebuilt) c.io.err("index rebuilt\n");
  const d = decideNext(c.root, c.cfg, data, want);
  if (d.action !== "skill" || d.change === null || d.command !== ranCommand(c.cfg, d.change, name)) {
    const next = runCommand(c.cfg.cli.run, `next${want === undefined ? "" : ` --change ${want}`}`);
    c.io.err(`ran: next does not ask for the skill ${name}. It returns ${d.action}. No file changed. Run ${next}.\n`);
    return 1;
  }
  const r = writeRan(c.root, d.change, { moment: d.state === "skill_plan" ? "plan" : "review", name, result });
  c.io.out(c.json ? dumps({ change: d.change, moment: r.moment, name, path: r.path }) + "\n" : `recorded ${name} for ${d.change}\n`);
  return 0;
}
