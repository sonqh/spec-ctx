// REQ-QRY-033 REQ-QRY-043 BM25, and the score of a requirement by the words that it shares with a task (109/D3).
const K1 = 1.2;
const B = 0.75;

/** The BM25 score of each document. `counts[d][t]` is the weighted count of term `t` in document `d`, and `lens[d]` is its length. */
export function bm25(counts: number[][], lens: number[]): number[] {
  const n = counts.length;
  const sum = lens.reduce((a, x) => a + x, 0);
  const avg = n === 0 || sum === 0 ? 1 : sum / n;
  const idf = (counts[0] ?? []).map((_, t) => {
    const df = counts.filter((c) => c[t]).length;
    return Math.log(1 + (n - df + 0.5) / (df + 0.5));
  });
  return counts.map((c, d) => {
    let score = 0;
    c.forEach((f, t) => {
      if (f) score += (idf[t]! * (f * (K1 + 1))) / (f + K1 * (1 - B + (B * lens[d]!) / avg));
    });
    return Math.round(score * 1e9) / 1e9;
  });
}

/** Words that most task lines hold, so they do not tell one requirement from another. */
const COMMON = new Set(
  ("the a an and or of to in for with on it is are be as by that this from at no not one each its every same when then shall should must can cannot " +
    "into after before only so also has have does do add write change use run new name names file files test tests line lines task tasks").split(" "),
);
/** Scripts that put no space between two words. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** The words of a text in lower case. A run of an unspaced script gives its pairs of letters. */
function words(text: string): string[] {
  const out: string[] = [];
  for (const w of text.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    const chars = [...w];
    if (UNSPACED.test(w)) for (let i = 1; i < chars.length; i++) out.push(chars[i - 1]! + chars[i]!);
    else if (chars.length > 1 && !COMMON.has(w)) out.push(w);
  }
  return out;
}

/** REQ-QRY-043 the score of each document for the words of `query`. A word in the title counts three times. */
export function wordScores(docs: { title: string; text: string }[], query: string): number[] {
  const bags = docs.map((d) => {
    const m = new Map<string, number>();
    for (const w of words(d.title)) m.set(w, (m.get(w) ?? 0) + 3);
    for (const w of words(d.text)) m.set(w, (m.get(w) ?? 0) + 1);
    return m;
  });
  const terms = [...new Set(words(query))];
  return bm25(bags.map((m) => terms.map((t) => m.get(t) ?? 0)), bags.map((m) => [...m.values()].reduce((a, x) => a + x, 0)));
}
