// REQ-IDX-029 the name of a requirement with no ID (109/D1, 109/D2).
import { createHash } from "node:crypto";
import { capNameOf } from "./changepath.ts";
import type { Entry, Index } from "./types.ts";

/** The most characters of a title in a name. */
const MAX_TITLE = 40;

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
  // long titles often start alike, so the hash of the whole title keeps their names apart
  return `${cap}#${chars.slice(0, word > 0 ? word : MAX_TITLE).join("")}~${createHash("sha256").update(slug).digest("hex").slice(0, 4)}`;
}

/**
 * REQ-QRY-042 the entries of the index with the requirements that have no ID, for retrieval only. `check`, `stats`,
 * `next`, `impact`, and the gate read `entries`, because no task, tag, or evidence can cite a name.
 */
export function withNames(data: Index): Entry[] {
  return data.names ? [...data.entries, ...data.names] : data.entries;
}
