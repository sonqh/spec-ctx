// REQ-IDX-002 record shape of .ctx/index.json.

/** REQ-IDX-017 a declared kind is any other string. The built-in names stay for autocomplete. */
export type Kind = "req" | "scn" | "adr" | "decision" | "task" | "code" | "test" | "change" | "cap" | (string & {});
export type Status = "active" | "modified" | "removed" | "archived" | "done" | "open";

export interface Entry {
  id: string;
  kind: Kind;
  file: string;
  line: number;
  title: string;
  text: string;
  change: string;
  status: Status;
  canonical: boolean;
  refs: string[];
  scenarios?: string[];
  /** REQ-IDX-009 paths that an active task line names in backticks. */
  paths?: string[];
  /** REQ-IDX-012 `design:<key>/D<n>` links of a task. The only stored link. */
  links?: string[];
  /** REQ-IDX-029 only in `names`: the header has no ID, and `id` holds its name. */
  named?: true;
}

/** file, line, rule, detail */
export type Problem = [string, number, string, string];

export interface Scanned {
  count: number;
  /** REQ-IDX-032 one digest of the scan config and of the facts of each file */
  digest: string;
  newest_mtime_ms: number;
}

export interface Index {
  /** REQ-IDX-030 the version of spec-ctx that wrote the index. */
  engine: string;
  entries: Entry[];
  problems: Problem[];
  scanned: Scanned;
  scn_named: string[];
  /** REQ-IDX-029 the requirements with no ID, by name. Only with one. Retrieval alone reads them. */
  names?: Entry[];
  /** REQ-IDX-004 only with a declared kind: the declarations in config order and the scanned symlink targets (091/D9) */
  kinds?: KindsKey;
}

/** REQ-IDX-004 the part of the config and the file tree that a stat walk does not see */
export interface KindsKey {
  declared: unknown[];
  links: [string, string][];
}
