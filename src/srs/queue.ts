import type { Chunk, Deck } from '../data/types';
import { parseCardId } from '../data/types';
import { shuffle, type Rng } from './questions';
import { LEARN_AHEAD_MS, startOfDay } from './scheduler';
import type { CardRecord } from './types';

export function dueCards(cards: CardRecord[], now: Date, learnAheadMs = 0): CardRecord[] {
  const limit = now.getTime() + learnAheadMs;
  return cards.filter((c) => c.fsrs.due.getTime() <= limit).sort((a, b) => a.fsrs.due.getTime() - b.fsrs.due.getTime());
}

/** Shuffles cards, then nudges apart the two directions of the same item so they are not back to back. */
export function interleave(ids: string[], rng: Rng = Math.random): string[] {
  const itemOf = (id: string) => parseCardId(id).itemId;
  const remaining = shuffle(ids, rng);
  const left = new Map<string, number>();
  for (const id of remaining) left.set(itemOf(id), (left.get(itemOf(id)) ?? 0) + 1);

  const out: string[] = [];
  while (remaining.length) {
    const last = out.length ? itemOf(out[out.length - 1]) : null;
    let best = -1;
    for (let i = 0; i < remaining.length; i++) {
      const it = itemOf(remaining[i]);
      if (it === last) continue;
      // Taking items with the most cards left first avoids being forced into a back-to-back pair at the end.
      if (best < 0 || left.get(it)! > left.get(itemOf(remaining[best]))!) best = i;
    }
    if (best < 0) best = 0;
    const [id] = remaining.splice(best, 1);
    left.set(itemOf(id), left.get(itemOf(id))! - 1);
    out.push(id);
  }
  return out;
}

/** After an answer, cards that come due again soon (learning steps) go back into the session a few cards later. */
export function requeue(queue: string[], answered: string, comesBackSoon: boolean, gap = 3): string[] {
  const rest = queue.filter((id) => id !== answered);
  if (!comesBackSoon) return rest;
  const pos = Math.min(rest.length, gap);
  return [...rest.slice(0, pos), answered, ...rest.slice(pos)];
}

export function comesBackSoon(card: CardRecord, now: Date): boolean {
  return card.fsrs.due.getTime() <= now.getTime() + LEARN_AHEAD_MS;
}

export function introducedItemIds(cards: CardRecord[]): Set<string> {
  return new Set(cards.map((c) => c.itemId));
}

export function itemsIntroducedToday(cards: CardRecord[], now: Date): number {
  const start = startOfDay(now).getTime();
  return new Set(cards.filter((c) => c.introducedAt.getTime() >= start).map((c) => c.itemId)).size;
}

/** The next curriculum chunk with items not yet introduced (optionally within one category), limited to those new items. */
export function nextChunk(deck: Deck, introduced: Set<string>, categoryId?: string): Chunk | null {
  for (const chunk of deck.chunks) {
    if (categoryId && chunk.categoryId !== categoryId) continue;
    const fresh = chunk.itemIds.filter((id) => !introduced.has(id));
    if (fresh.length) return { ...chunk, itemIds: fresh };
  }
  return null;
}
