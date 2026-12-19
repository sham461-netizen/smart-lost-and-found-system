import type { DocReport, MatchResult } from '@/types';

/**
 * Weighted Smart Matching Engine
 * ------------------------------
 * Score composition (0–100):
 *   - Document type   → 40%
 *   - Holder name     → 30%
 *   - City            → 20%
 *   - Last 4 digits   → 10%
 *
 * A pair is only comparable when one side is `lost` and the other `found`
 * and the document kinds are the same family we can match on.
 */

export const WEIGHTS = { type: 40, name: 30, city: 20, last4: 10 } as const;

/** Normalize Arabic/English text for fuzzy comparison. */
function norm(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ى]/g, 'ي')
    .replace(/[-_.,]/g, ' ')
    .replace(/\s+/g, ' ');
}

/** Token-level similarity: fraction of name tokens shared between both sides. */
function nameSimilarity(a: string, b: string): number {
  const ta = norm(a).split(' ').filter(Boolean);
  const tb = norm(b).split(' ').filter(Boolean);
  if (!ta.length || !tb.length) return 0;
  let hits = 0;
  const pool = [...tb];
  for (const tok of ta) {
    const i = pool.indexOf(tok);
    if (i !== -1) {
      hits++;
      pool.splice(i, 1);
    } else if (pool.some((p) => p.length > 2 && (p.startsWith(tok) || tok.startsWith(p)))) {
      hits += 0.5;
    }
  }
  return hits / Math.max(ta.length, tb.length);
}

/** Compare two reports and return their weighted 0–100 score. */
export function scorePair(a: DocReport, b: DocReport): number {
  if (a.reportKind === b.reportKind) return 0; // only lost↔found pairs
  if (a.kind !== b.kind) return 0;

  const typeScore = WEIGHTS.type; // kinds already equal
  const nameScore = WEIGHTS.name * nameSimilarity(a.holderName, b.holderName);
  const cityScore = WEIGHTS.city * (norm(a.city) === norm(b.city) ? 1 : 0);
  const last4Score = WEIGHTS.last4 * (a.last4 === b.last4 ? 1 : 0);
  return Math.round(typeScore + nameScore + cityScore + last4Score);
}

/**
 * Find all cross-kind matches for a freshly submitted report against the
 * existing corpus, sorted by score (best first).
 */
export function findMatches(candidate: DocReport, corpus: DocReport[]): MatchResult[] {
  const out: MatchResult[] = [];
  for (const other of corpus) {
    if (other.id === candidate.id) continue;
    const score = scorePair(candidate, other);
    if (score >= 50) {
      out.push(
        candidate.reportKind === 'lost'
          ? { lostId: candidate.id, foundId: other.id, score }
          : { lostId: other.id, foundId: candidate.id, score },
      );
    }
  }
  return out.sort((x, y) => y.score - x.score);
}

/** Average score across all recorded matches (admin analytics). */
export function averageScore(matches: MatchResult[]): number {
  if (!matches.length) return 0;
  return Math.round(matches.reduce((s, m) => s + m.score, 0) / matches.length);
}
