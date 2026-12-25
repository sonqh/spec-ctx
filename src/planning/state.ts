// REQ-LOOP-023 REQ-LOOP-024 the planning state of one change, read from its files. The graph is the spec-driven schema of OpenSpec 2.2.0.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { metadata } from "../validate/change.ts";

export const SCHEMA = "spec-driven";

interface Artifact {
  id: string;
  /** The file or folder that holds the output, as OpenSpec writes it. */
  generates: string;
  requires: string[];
}

/** The four artifacts of the spec-driven schema, in the order of its schema.yaml. */
const ARTIFACTS: Artifact[] = [
  { id: "proposal", generates: "proposal.md", requires: [] },
  { id: "specs", generates: "specs/**/*.md", requires: ["proposal"] },
  { id: "design", generates: "design.md", requires: ["proposal"] },
  { id: "tasks", generates: "tasks.md", requires: ["specs", "design"] },
];

export interface ArtifactState {
  id: string;
  status: "done" | "ready" | "blocked" | "skipped";
  missingDeps?: string[];
}

export type Planning =
  | { ok: true; schema: string; artifacts: ArtifactState[]; complete: boolean; next: { id: string; path: string } | null }
  | { ok: false; schema: string };

/** The `schema:` key of openspec/config.yaml, or of config.yml when config.yaml is absent. Null when there is none. */
export function configSchema(root: string): string | null {
  for (const name of ["config.yaml", "config.yml"]) {
    const file = join(root, "openspec", name);
    if (!existsSync(file)) continue;
    for (const l of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = /^schema\s*:\s*(.*?)\s*$/.exec(l);
      if (m) return m[1]!.replace(/\s+#.*$/, "").replace(/^(["'])(.*)\1$/, "$2") || null;
    }
    return null;
  }
  return null;
}

/** The schema of a change: its `.openspec.yaml`, then the config, then spec-driven. */
export function schemaOf(root: string, changeDir: string): string {
  return metadata(changeDir)?.get("schema") || configSchema(root) || SCHEMA;
}

function hasMarkdown(dir: string): boolean {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return false;
  }
  for (const n of names) {
    if (n.startsWith(".")) continue;
    const p = join(dir, n);
    try {
      if (statSync(p).isDirectory() ? hasMarkdown(p) : n.endsWith(".md")) return true;
    } catch {
      // a broken link or an entry that vanished: skip it
    }
  }
  return false;
}

function exists(changeDir: string, a: Artifact): boolean {
  if (a.generates.includes("*")) return hasMarkdown(join(changeDir, a.generates.split("/")[0]!));
  try {
    return statSync(join(changeDir, a.generates)).isFile();
  } catch {
    return false;
  }
}

/** The state of `openspec/changes/<folder>/`. A schema other than spec-driven is not supported. */
export function planningState(root: string, folder: string): Planning {
  const changeDir = join(root, "openspec", "changes", folder);
  const schema = schemaOf(root, changeDir);
  if (schema !== SCHEMA) return { ok: false, schema };
  const done = new Set(ARTIFACTS.filter((a) => exists(changeDir, a)).map((a) => a.id));
  // skip_specs counts only when the schema key loads, as the validator has it (REQ-CHK-017)
  const meta = metadata(changeDir);
  const skipped = new Set<string>();
  if (meta?.get("skip_specs") === "true" && meta.get("schema")) {
    for (const a of ARTIFACTS) if (a.generates.startsWith("specs/") && !done.has(a.id)) { done.add(a.id); skipped.add(a.id); }
  }
  const ready = ARTIFACTS.filter((a) => !done.has(a.id) && a.requires.every((r) => done.has(r)));
  const artifacts = ARTIFACTS.map((a): ArtifactState => {
    if (skipped.has(a.id)) return { id: a.id, status: "skipped" };
    if (done.has(a.id)) return { id: a.id, status: "done" };
    if (ready.includes(a)) return { id: a.id, status: "ready" };
    return { id: a.id, status: "blocked", missingDeps: a.requires.filter((r) => !done.has(r)) };
  });
  const first = ready[0];
  const path = first === undefined ? "" : first.generates.startsWith("specs/") ? "specs/<capability>/spec.md" : first.generates;
  return { ok: true, schema, artifacts, complete: ARTIFACTS.every((a) => done.has(a.id)), next: first === undefined ? null : { id: first.id, path } };
}

/** REQ-CHK-029 the change has its proposal, and no spec and no task yet. The owner decides on the proposal alone (REQ-LOOP-042). */
export function proposalOnly(root: string, folder: string): boolean {
  const st = planningState(root, folder);
  if (!st.ok) return false;
  const done = st.artifacts.filter((a) => a.status === "done").map((a) => a.id);
  return done.includes("proposal") && !done.includes("specs") && !done.includes("tasks");
}

/** REQ-LOOP-024 the command text of the plan action while planning is open. */
export function stepText(change: string, next: { id: string; path: string }): string {
  return `Write ${next.path} of ${change}, the ${next.id} artifact. See the plan action of specctx-run.`;
}
