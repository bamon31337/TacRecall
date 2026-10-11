import { State } from 'ts-fsrs';
import type { Category, Deck, Item } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { LEARN_AHEAD_MS, retrievability, startOfDay } from './scheduler';
import type { CardRecord, ReviewRecord } from './types';

export type MasteryLevel = 'new' | 'learning' | 'familiar' | 'strong';

/** Ordered weakest → strongest. Mastery requires both directions (number↔meaning). */
export const MASTERY_LEVELS: MasteryLevel[] = ['new', 'learning', 'familiar', 'strong'];

export const MASTERY_COPY: Record<MasteryLevel, { label: string; short: string }> = {
  new: { label: 'New', short: 'Not practiced yet' },
  learning: { label: 'Learning', short: 'Started, but not yet remembered after a gap' },
  familiar: { label: 'Familiar', short: 'Remembered after a gap of days' },
  strong: { label: 'Strong', short: 'Remembered over several weeks' },
};

/**
 * FSRS stability (days until recall drops to 90%) needed for each level.
 * One Learn sitting leaves a card around 2 days, a first successful spaced review lifts it to 7–11, a second to 25+.
 */
export const FAMILIAR_STABILITY_DAYS = 5;
export const STRONG_STABILITY_DAYS = 21;

export type MasteryCounts = Record<MasteryLevel, number>;

export function emptyMasteryCounts(): MasteryCounts {
  return { new: 0, learning: 0, familiar: 0, strong: 0 };
}

export function itemCards(item: Item, cards: Map<string, CardRecord>): (CardRecord | undefined)[] {
  return DIRECTIONS.map((d) => cards.get(cardId(item.id, d)));
}

/** Predicted chance of recalling the item in both directions right now, averaged; unseen cards count as 0. */
export function itemRecall(item: Item, cards: Map<string, CardRecord>, at: Date): number {
  const rs = itemCards(item, cards).map((c) => (c ? retrievability(c.fsrs, at) : 0));
  return rs.reduce((a, b) => a + b, 0) / rs.length;
}

/** Mastery of one direction (one card). A card that exists but was never answered is still new. */
export function cardLevel(card: CardRecord | undefined): MasteryLevel {
  if (!card || card.fsrs.state === State.New) return 'new';
  if (card.fsrs.state !== State.Review || card.fsrs.stability < FAMILIAR_STABILITY_DAYS) return 'learning';
  return card.fsrs.stability >= STRONG_STABILITY_DAYS ? 'strong' : 'familiar';
}

/** An item is only as strong as its weaker direction; once either direction is practiced it is at least Learning. */
export function masteryLevel(item: Item, cards: Map<string, CardRecord>): MasteryLevel {
  const levels = itemCards(item, cards).map(cardLevel);
  if (levels.every((l) => l === 'new')) return 'new';
  const weakest = Math.min(...levels.map((l) => MASTERY_LEVELS.indexOf(l)));
  return MASTERY_LEVELS[Math.max(weakest, MASTERY_LEVELS.indexOf('learning'))];
}

/** Familiar or Strong — both directions are out of the learning steps. */
export function isSolid(level: MasteryLevel): boolean {
  return level === 'familiar' || level === 'strong';
}

export function masteryBreakdown(items: Item[], cards: Map<string, CardRecord>): MasteryCounts {
  const counts = emptyMasteryCounts();
  for (const item of items) counts[masteryLevel(item, cards)]++;
  return counts;
}

export function solidCount(counts: MasteryCounts): number {
  return counts.familiar + counts.strong;
}

export interface CategoryStats {
  category: Category;
  total: number;
  /** Items that have been started (at least one card exists). Prefer mastery counts for display. */
  introduced: number;
  mastery: MasteryCounts;
  solid: number;
  recall: number;
  recallAtExam: number | null;
}

export function categoryStats(deck: Deck, cards: Map<string, CardRecord>, now: Date, exam: Date | null): CategoryStats[] {
  return deck.categories.map((category) => {
    const items = deck.items.filter((i) => i.categoryId === category.id);
    const mastery = masteryBreakdown(items, cards);
    const avg = (at: Date) => items.reduce((s, i) => s + itemRecall(i, cards, at), 0) / Math.max(1, items.length);
    return {
      category,
      total: items.length,
      introduced: items.filter((i) => itemCards(i, cards).some(Boolean)).length,
      mastery,
      solid: solidCount(mastery),
      recall: avg(now),
      recallAtExam: exam && exam > now ? avg(exam) : null,
    };
  });
}

export function overallRecall(deck: Deck, cards: Map<string, CardRecord>, at: Date): number {
  return deck.items.reduce((s, i) => s + itemRecall(i, cards, at), 0) / Math.max(1, deck.items.length);
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Consecutive study days ending today (or yesterday, so the streak isn't lost before today's session). */
export function studyStreak(reviews: ReviewRecord[], now: Date): number {
  const days = new Set(reviews.map((r) => dayKey(r.at)));
  const cursor = startOfDay(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function reviewsToday(reviews: ReviewRecord[], now: Date): ReviewRecord[] {
  const start = startOfDay(now).getTime();
  return reviews.filter((r) => r.at.getTime() >= start);
}

export interface WeakCard {
  card: CardRecord;
  score: number;
}

/** Introduced cards ranked by weakness: low predicted recall, past lapses, and recent misses. */
export function weakCards(cards: CardRecord[], reviews: ReviewRecord[], now: Date, limit = 15): WeakCard[] {
  const recentWrong = new Map<string, number>();
  const byCard = new Map<string, ReviewRecord[]>();
  for (const r of reviews) byCard.set(r.cardId, [...(byCard.get(r.cardId) ?? []), r]);
  for (const [id, rs] of byCard) {
    const last = rs.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 5);
    recentWrong.set(id, last.filter((r) => r.outcome === 'wrong').length);
  }
  return cards
    .filter((c) => c.fsrs.state !== State.New)
    .map((card) => ({
      card,
      score: 1 - retrievability(card.fsrs, now) + 0.15 * card.fsrs.lapses + 0.2 * (recentWrong.get(card.id) ?? 0),
    }))
    .filter((w) => w.score >= 0.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export interface ReviewForecast {
  /** Cards that can be reviewed right now (including the short learn-ahead window). */
  readyNow: number;
  /** Cards that become due later today; mostly short learning steps from today's study. */
  laterToday: number;
  /** When the next not-yet-ready card comes due. */
  nextAt: Date | null;
}

export function reviewForecast(cards: CardRecord[], now: Date, learnAheadMs = LEARN_AHEAD_MS): ReviewForecast {
  const ready = now.getTime() + learnAheadMs;
  const endOfDay = startOfDay(now).getTime() + 24 * 60 * 60 * 1000;
  let readyNow = 0;
  let laterToday = 0;
  let nextAt: Date | null = null;
  for (const c of cards) {
    const due = c.fsrs.due.getTime();
    if (due <= ready) readyNow++;
    else {
      if (due < endOfDay) laterToday++;
      if (!nextAt || due < nextAt.getTime()) nextAt = c.fsrs.due;
    }
  }
  return { readyNow, laterToday, nextAt };
}

/**
 * A category is ready for speed practice once every item in it is solid both ways and predicted recall is high.
 * The speed drill stays available either way; this only decides whether to warn first.
 */
export function speedDrillReady(deck: Deck, categoryId: string, cards: Map<string, CardRecord>, now: Date): boolean {
  const items = deck.items.filter((i) => i.categoryId === categoryId);
  if (!items.length) return false;
  if (!items.every((i) => isSolid(masteryLevel(i, cards)))) return false;
  const recall = items.reduce((s, i) => s + itemRecall(i, cards, now), 0) / items.length;
  return recall >= 0.85;
}

/** Correct and missed answers per card, from the answer log. */
export function answerCounts(reviews: ReviewRecord[], id: string): { right: number; missed: number } {
  let right = 0;
  let missed = 0;
  for (const r of reviews) {
    if (r.cardId !== id) continue;
    if (r.outcome === 'wrong') missed++;
    else right++;
  }
  return { right, missed };
}
