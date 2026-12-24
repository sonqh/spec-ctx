// REQ-IDX-025 the one place that declares the ID patterns of REQ, SCN, and ADR (105/D1). It imports nothing (105/D2).
// Each export is pattern source text. A caller adds its own anchors, groups, and flags, so no RegExp object is shared.

/** A capability code. */
export const CAP = "[A-Z]{2,6}";
/** The number of a REQ or an ADR, and the number of the requirement in a SCN. */
export const NUM = "\\d{3}";
/** The number of a scenario in its requirement. */
export const SUB = "\\d+";

export const reqId = (cap = CAP, num = NUM): string => `REQ-${cap}-${num}`;
export const scnId = (cap = CAP, num = NUM, sub = SUB): string => `SCN-${cap}-${num}-${sub}`;
export const adrId = (num = NUM): string => `ADR-${num}`;

export const REQ = reqId();
export const SCN = scnId();
export const ADR = adrId();
/** One ID of the three kinds. It has no group, so a caller wraps it. */
export const ANY = `${REQ}|${SCN}|${ADR}`;

/** A REQ ID with its capability code and its number as groups. */
export const REQ_PARTS = reqId(`(${CAP})`, `(${NUM})`);
/** A SCN ID with its capability code and its two numbers as groups. */
export const SCN_PARTS = scnId(`(${CAP})`, `(${NUM})`, `(${SUB})`);
/** The start of a REQ ID, with the capability code as its group. */
export const REQ_CAP_PREFIX = `REQ-(${CAP})-`;
/** The shape of a command input: a REQ or a SCN, each with or without a scenario number. */
export const INPUT_REQ_SCN = `(?:REQ|SCN)-${CAP}-${NUM}(?:-${SUB})?`;

/** The loose REQ form of the delta fallback: any capability code and any number (105/D3). */
export const LOOSE_REQ = "REQ-[A-Z0-9]+-\\d+";
/** The loose form of a template header: any token after the kind (105/D3). */
export const LOOSE_HEADER_ID = "(?:REQ|SCN)-[^\\s\\]\"'`]+";

/** For git grep, which reads POSIX extended syntax and has no `\d`. */
export const GREP_KINDS = "REQ|SCN|ADR";
export const GREP_ADR = "ADR-[0-9]";
