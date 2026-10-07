import { State } from 'ts-fsrs';
import type { Category, Deck, Item } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { daysUntil, retrievability, startOfDay } from './scheduler';
import type { CardRecord, ReviewRecord } from './types';

export type MasteryLevel = 'new' | 'learning' | 'familiar' | 'strong';

export function itemCards(item: Item, cards: Map<string, CardRecord>): (CardRecord | undefined)[] {
  return DIRECTIONS.map((d) => cards.get(cardId(item.id, d)));
}

/** Predicted chance of recalling the item in both directions right now, averaged; unseen cards count as 0. */
export function itemRecall(item: Item, cards: Map<string, CardRecord>, at: Date): number {
  const rs = itemCards(item, cards).map((c) => (c ? retrievability(c.fsrs, at) : 0));
  return rs.reduce((a, b) => a + b, 0) / rs.length;
}

export function masteryLevel(item: Item, cards: Map<string, CardRecord>): MasteryLevel {
  const cs = itemCards(item, cards);
  if (cs.every((c) => !c)) return 'new';
  if (cs.some((c) => !c || c.fsrs.state !== State.Review)) return 'learning';
  const minStability = Math.min(...cs.map((c) => c!.fsrs.stability));
  return minStability >= 14 ? 'strong' : 'familiar';
}

export interface CategoryStats {
  category: Category;
  total: number;
  introduced: number;
  recall: number;
  recallAtExam: number | null;
}

export function categoryStats(deck: Deck, cards: Map<string, CardRecord>, now: Date, exam: Date | null): CategoryStats[] {
  return deck.categories.map((category) => {
    const items = deck.items.filter((i) => i.categoryId === category.id);
    const avg = (at: Date) => items.reduce((s, i) => s + itemRecall(i, cards, at), 0) / Math.max(1, items.length);
    return {
      category,
      total: items.length,
      introduced: items.filter((i) => itemCards(i, cards).some(Boolean)).length,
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

/** New items per day needed to finish introducing everything 3 days before the exam (review-only at the end). */
export function suggestedNewPerDay(remainingItems: number, exam: Date | null, now: Date, fallback: number): number {
  if (!exam || remainingItems === 0) return fallback;
  const days = Math.max(1, daysUntil(exam, now) - 3);
  return Math.max(1, Math.ceil(remainingItems / days));
}

/** The day the last item gets introduced at `perDay`, given `availableToday` new slots still open today. */
export function projectedFinish(remainingItems: number, perDay: number, now: Date, availableToday = perDay): Date {
  const afterToday = Math.max(0, remainingItems - availableToday);
  const d = startOfDay(now);
  d.setDate(d.getDate() + Math.ceil(afterToday / Math.max(1, perDay)));
  return d;
}

/** A category's speed drill unlocks once every card in it has graduated and predicted recall is high. */
export function speedDrillUnlocked(deck: Deck, categoryId: string, cards: Map<string, CardRecord>, now: Date): boolean {
  const items = deck.items.filter((i) => i.categoryId === categoryId);
  if (!items.length) return false;
  for (const item of items) {
    if (itemCards(item, cards).some((c) => !c || c.fsrs.state !== State.Review)) return false;
  }
  const recall = items.reduce((s, i) => s + itemRecall(i, cards, now), 0) / items.length;
  return recall >= 0.85;
}
