import { createEmptyCard, fsrs, Rating, State, type Card as FsrsCard, type Grade } from 'ts-fsrs';
import type { AnswerFormat, Outcome } from './types';
import type { Direction } from '../data/types';

const DAY = 24 * 60 * 60 * 1000;
/**
 * How early a card may be reviewed or pulled back into the current sitting.
 * A miss is due in about a minute, so it still comes back before you leave.
 * A correct first answer is due in about 10 minutes, which is past this window,
 * so it waits for Review later today instead of repeating in the same quiz.
 */
export const LEARN_AHEAD_MS = 2 * 60 * 1000;
export const EXAM_CRUNCH_DAYS = 14;

/** Parses a `YYYY-MM-DD` exam date as local midnight. */
export function parseExamDate(examDate: string | null | undefined): Date | null {
  if (!examDate) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(examDate);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function daysUntil(target: Date, now: Date): number {
  return Math.round((startOfDay(target).getTime() - startOfDay(now).getTime()) / DAY);
}

export function targetRetention(now: Date, exam: Date | null): number {
  if (exam && exam > now && daysUntil(exam, now) <= EXAM_CRUNCH_DAYS) return 0.95;
  return 0.9;
}

export function makeScheduler(now: Date, exam: Date | null) {
  return fsrs({ request_retention: targetRetention(now, exam), enable_fuzz: true, enable_short_term: true });
}

export function newFsrsCard(now: Date): FsrsCard {
  return createEmptyCard(now);
}

/**
 * Pulls a due date back so the card is seen again before the exam.
 * The final review lands on the morning of the day before the exam, or exam morning if that has passed.
 */
export function clampDueToExam(card: FsrsCard, now: Date, exam: Date | null): FsrsCard {
  if (!exam || exam <= now) return card;
  const examEve = new Date(startOfDay(exam).getTime() - DAY + 6 * 60 * 60 * 1000);
  const cap = examEve > now ? examEve : startOfDay(exam);
  if (card.due <= cap) return card;
  return { ...card, due: cap };
}

export function schedule(card: FsrsCard, grade: Grade, now: Date, exam: Date | null): { card: FsrsCard } {
  const result = makeScheduler(now, exam).next(card, now, grade);
  return { card: clampDueToExam(result.card, now, exam) };
}

export function retrievability(card: FsrsCard, at: Date): number {
  if (card.state === State.New || !card.last_review) return 0;
  return makeScheduler(at, null).get_retrievability(card, at, false);
}

/** Time thresholds (ms) for a correct answer: faster than `easy` is Easy, slower than `hard` is Hard. */
function thresholds(format: AnswerFormat, direction: Direction): { easy: number; hard: number } {
  // A matching board has no per-item answer time.
  if (format === 'match') return { easy: 0, hard: Infinity };
  if (format === 'choice') return { easy: 0, hard: 10_000 };
  return direction === 'reverse' ? { easy: 4_000, hard: 12_000 } : { easy: 8_000, hard: 20_000 };
}

/**
 * Converts an objectively graded answer into an FSRS rating.
 * Multiple choice can never earn Easy, and a near-miss, a self-override, or peeking at the memory hook never earns more than Hard.
 */
export function ratingFor(opts: {
  outcome: Outcome;
  format: AnswerFormat;
  direction: Direction;
  ms: number;
  overridden?: boolean;
  usedHint?: boolean;
}): Grade {
  const { outcome, format, direction, ms, overridden, usedHint } = opts;
  if (outcome === 'wrong' && !overridden) return Rating.Again;
  if (overridden || usedHint || outcome === 'close') return Rating.Hard;
  const t = thresholds(format, direction);
  if (ms > t.hard) return Rating.Hard;
  if (t.easy > 0 && ms < t.easy) return Rating.Easy;
  return Rating.Good;
}

/** New and shaky cards are asked as multiple choice; stable cards require typing. */
export function chooseFormat(card: FsrsCard | undefined, preference: 'auto' | 'choice' | 'typed'): 'choice' | 'typed' {
  if (preference !== 'auto') return preference;
  if (!card || card.state !== State.Review || card.stability < 2) return 'choice';
  return 'typed';
}
