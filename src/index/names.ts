// REQ-IDX-029 the name of a requirement with no ID (109/D1, 109/D2).
import { createHash } from "node:crypto";
import { LOOSE_REQ } from "../ids/grammar.ts";
import { capNameOf } from "./changepath.ts";
import type { Entry, Index } from "./types.ts";

/** The most characters of a title in a name. */
const MAX_TITLE = 40;

// The loose form on purpose: a delta title may hold an ID that the index does not take (105/D3).
export const ID_PREFIX = new RegExp(`^\\[?${LOOSE_REQ}\\]?\\s*`);

/** 085/D3 fold a requirement title: no ID prefix, NFC, lower case with no locale, no markup, one space. */
export function fold(title: string): string {
  return title.replace(ID_PREFIX, "").normalize("NFC").toLowerCase().replace(/[`*_]/g, "").replace(/\s+/g, " ").trim();
}

/** The hash of a title. It keeps two titles apart that give the same name. */
const mark = (title: string): string => `~${createHash("sha256").update(fold(title)).digest("hex").slice(0, 4)}`;

/**
 * `<cap>#<title>` for a requirement header with no ID, or null for a file that is no capability spec. A name is no ID:
 * a new title gives a new name. So only the index holds it, and no command writes it into a project file.
 */
export function nameOf(file: string, title: string): string | null {
  const cap = capNameOf(file);
  const slug = title.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, "-").replace(/^-|-$/g, "");
  if (!cap || !slug) return null;
  const chars = [...slug];
  if (chars.length <= MAX_TITLE) return `${cap}#${slug}`;
  // the search takes one character more, so a word that ends at the limit stays whole
  const word = chars.slice(0, MAX_TITLE + 1).lastIndexOf("-");
  // long titles often start alike
  return `${cap}#${chars.slice(0, word > 0 ? word : MAX_TITLE).join("")}${mark(title)}`;
}

/** Titles that differ only in signs, such as `Support C` and `Support C++`, give one name. Then each of them gets the hash. */
export function splitNames(names: Entry[]): void {
  const titles = new Map<string, Set<string>>();
  for (const e of names) titles.set(e.id, (titles.get(e.id) ?? new Set<string>()).add(fold(e.title)));
  for (const e of names) if (titles.get(e.id)!.size > 1) e.id += mark(e.title);
}

/**
 * REQ-QRY-042 the entries of the index with the requirements that have no ID, for retrieval only. `check`, `stats`,
 * `next`, `impact`, and the gate read `entries`, because no task, tag, or evidence can cite a name.
 */
export function withNames(data: Index): Entry[] {
  return data.names ? [...data.entries, ...data.names] : data.entries;
}
