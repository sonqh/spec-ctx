// REQ-DIST-017 what init says to do next, from the state of the specs.
import { UsageExit } from "../cli/errors.ts";
import { loadConfigOrExit } from "../cli/config.ts";
import { ConfigError } from "../config.ts";
import { planAdopt } from "../adopt/plan.ts";
import { loadIndex } from "../index/build.ts";
import { nextTask } from "../tasks/tasks.ts";
import { runCommand } from "../runcmd.ts";

export interface Detected {
  /** headers that need an ID, 0 when none */
  needs_id: number;
  /** the summary line, or null */
  summary: string | null;
  /** the next command, with the run prefix and without `next: ` */
  next: string;
}

/**
 * Read the specs with the adopt planner. The planner writes nothing. When no header needs an ID, loadIndex can write
 * the index, in a place that git ignores (REQ-IDX-031). Only a usage or config error gives the status fallback.
 * Any other throw propagates.
 */
export function detectNext(root: string, run: string): Detected {
  const status: Detected = { needs_id: 0, summary: null, next: runCommand(run, "status") };
  try {
    const cfg = loadConfigOrExit(root);
    const plan = planAdopt(root, cfg);
    if (plan.edits.length > 0) {
      const files = new Set(plan.edits.map((e) => e.file)).size;
      const caps = plan.caps.filter((c) => c.derived).length;
      return {
        needs_id: plan.edits.length,
        summary: `specs: ${plan.edits.length} headers in ${files} files need an ID (${caps} capability codes). adopt --dry-run shows each one.`,
        next: runCommand(run, "adopt"),
      };
    }
    const task = nextTask(root, loadIndex(root, cfg).data.entries);
    return task ? { ...status, next: runCommand(run, `context ${task.id}`) } : status;
  } catch (e) {
    if (e instanceof UsageExit || e instanceof ConfigError) return status;
    throw e;
  }
}
