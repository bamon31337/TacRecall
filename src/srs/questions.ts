import { normalizeMeaning } from '../data/buildDeck';
import type { Deck, Direction, Item } from '../data/types';
import { cardId } from '../data/types';
import type { AnswerFormat } from './types';

export interface Option {
  id: string;
  label: string;
  correct: boolean;
}

export interface Question {
  cardId: string;
  item: Item;
  direction: Direction;
  format: AnswerFormat;
  options: Option[];
  /** The text the learner must produce. */
  expected: string;
}

export type Rng = () => number;

export function shuffle<T>(arr: T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function answerOf(item: Item, direction: Direction): string {
  return direction === 'forward' ? item.meaning : item.number;
}

/**
 * Picks wrong answers that are plausible: confusable items first, then the same category, then the same kind.
 * Items whose answer text matches the correct answer (for example two different "Mental" entries) are skipped.
 */
export function pickDistractors(
  deck: Deck,
  item: Item,
  direction: Direction,
  count: number,
  rng: Rng = Math.random,
  pool?: Item[],
): Item[] {
  const correctKey = direction === 'forward' ? normalizeMeaning(item.meaning) : item.number;
  const keyOf = (i: Item) => (direction === 'forward' ? normalizeMeaning(i.meaning) : i.number);
  const source = pool ?? deck.items;
  const candidates = source.filter((i) => i.id !== item.id && i.kind === item.kind && keyOf(i) !== correctKey);
  // Same meaning on the other list (Signal 53 / Code 76 "Mental"): offering the other number tests the odd/even rule.
  const twins =
    direction === 'reverse'
      ? source.filter((i) => i.kind !== item.kind && normalizeMeaning(i.meaning) === normalizeMeaning(item.meaning))
      : [];

  const confusable = [...twins, ...shuffle(candidates.filter((i) => item.confusableWith.includes(i.id)), rng)];
  const sameCategory = shuffle(
    candidates.filter((i) => !item.confusableWith.includes(i.id) && i.categoryId === item.categoryId),
    rng,
  );
  const rest = shuffle(
    candidates.filter((i) => !item.confusableWith.includes(i.id) && i.categoryId !== item.categoryId),
    rng,
  );

  const picked: Item[] = [];
  const keys = new Set([correctKey]);
  const take = (list: Item[], limit: number) => {
    for (const c of list) {
      if (picked.length >= count || limit <= 0) return;
      const k = keyOf(c);
      if (keys.has(k)) continue;
      keys.add(k);
      picked.push(c);
      limit--;
    }
  };
  take(confusable, pool ? count : 2);
  take(sameCategory, count);
  take(rest, count);
  return picked;
}

function distractorsWithFallback(deck: Deck, item: Item, direction: Direction, rng: Rng, pool?: Item[]): Item[] {
  const picked = pickDistractors(deck, item, direction, 3, rng, pool);
  if (!pool || picked.length >= 3) return picked;
  const keys = new Set([item, ...picked].map((i) => answerOf(i, direction).toLowerCase()));
  for (const extra of pickDistractors(deck, item, direction, 6, rng)) {
    if (picked.length >= 3) break;
    const k = answerOf(extra, direction).toLowerCase();
    if (keys.has(k)) continue;
    keys.add(k);
    picked.push(extra);
  }
  return picked;
}

export function buildQuestion(
  deck: Deck,
  item: Item,
  direction: Direction,
  format: AnswerFormat,
  rng: Rng = Math.random,
  pool?: Item[],
): Question {
  const options =
    format === 'choice'
      ? shuffle(
          [item, ...distractorsWithFallback(deck, item, direction, rng, pool)].map((i) => ({
            id: i.id,
            label: answerOf(i, direction),
            correct: i.id === item.id,
          })),
          rng,
        )
      : [];
  return { cardId: cardId(item.id, direction), item, direction, format, options, expected: answerOf(item, direction) };
}
