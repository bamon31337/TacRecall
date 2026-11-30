import type { Outcome } from './types';

const STOPWORDS = new Set(['a', 'an', 'the', 'or', 'of', 'to', 'by', 'in', 'on', 'at', 'and', 'with', 'for', 'is']);

const SYNONYMS: Record<string, string> = {
  headquarters: 'hq',
  department: 'dept',
  communications: 'comm',
  communication: 'comm',
  telephone: 'phone',
  cell: 'mobile',
  cellphone: 'mobile',
  car: 'vehicle',
  dead: 'doa',
  canine: 'k9',
  tech: 'technician',
};

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/hit[\s-]*(and|&)?[\s-]*(run|skip)/g, 'hitskip')
    .replace(/\bdead[\s-]+on[\s-]+arrival\b/g, 'doa')
    .replace(/\bhazardous[\s-]+materials?\b/g, 'hazmat')
    .replace(/\bk[\s-]+9\b/g, 'k9')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokens(s: string): string[] {
  return normalizeText(s)
    .split(' ')
    .filter((t) => t && !STOPWORDS.has(t))
    .map((t) => SYNONYMS[t] ?? t);
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function tokenMatches(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  // Word-stem variants such as "patrol" / "patroling" or "burglar" / "burglary".
  if (short.length >= 5 && long.startsWith(short)) return true;
  const longest = long.length;
  if (longest >= 8) return levenshtein(a, b) <= 2;
  if (longest >= 5) return levenshtein(a, b) <= 1;
  return false;
}

/**
 * Grades a typed meaning. "close" means the right idea with a typo or small wording difference.
 * Missing or extra key words (for example "Burglary" vs "Burglary in progress") are wrong, since
 * those differences are exactly what separates confusable items.
 */
export function gradeMeaning(answer: string, expected: string): Outcome {
  const a = normalizeText(answer);
  const e = normalizeText(expected);
  if (!a) return 'wrong';
  if (a === e) return 'correct';

  const at = tokens(answer);
  const et = tokens(expected);
  if (et.length === 0 || at.length === 0) return 'wrong';

  const used = new Set<number>();
  let matched = 0;
  let fuzzy = 0;
  for (const want of et) {
    let idx = at.findIndex((got, i) => !used.has(i) && got === want);
    if (idx < 0) {
      idx = at.findIndex((got, i) => !used.has(i) && tokenMatches(got, want));
      if (idx >= 0) fuzzy++;
    }
    if (idx >= 0) {
      used.add(idx);
      matched++;
    }
  }
  const coverage = matched / et.length;
  const precision = matched / at.length;
  if (coverage === 1 && precision === 1) return fuzzy ? 'close' : 'correct';
  if (coverage >= 0.75 && precision >= 0.75) return 'close';

  const similarity = 1 - levenshtein(a, e) / Math.max(a.length, e.length);
  if (similarity >= 0.85) return 'close';
  return 'wrong';
}

export function normalizeNumber(s: string): string {
  return s
    .toUpperCase()
    .replace(/\b(SIGNAL|CODE|SIG)\b/g, '')
    .replace(/[^0-9A-Z]/g, '');
}

export function gradeNumber(answer: string, expected: string): Outcome {
  const a = normalizeNumber(answer);
  return a && a === normalizeNumber(expected) ? 'correct' : 'wrong';
}
