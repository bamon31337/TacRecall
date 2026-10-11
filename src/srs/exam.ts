import type { Deck, Direction, Item } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { gradeMeaning, gradeNumber } from './grading';
import { shuffle, type Rng } from './questions';
import type { Outcome } from './types';

/** forward: given the number, write the meaning (the format of the real test). */
export type ExamDirection = 'forward' | 'reverse' | 'mixed';

export interface ExamQuestion {
  item: Item;
  direction: Direction;
  cardId: string;
}

export interface ExamAnswer extends ExamQuestion {
  given: string;
  outcome: Outcome;
}

/** Every item exactly once, in random order. */
export function buildExam(deck: Deck, direction: ExamDirection, rng: Rng = Math.random): ExamQuestion[] {
  return shuffle(deck.items, rng).map((item) => {
    const d = direction === 'mixed' ? DIRECTIONS[Math.floor(rng() * 2)] : direction;
    return { item, direction: d, cardId: cardId(item.id, d) };
  });
}

export function gradeExamAnswer(q: ExamQuestion, given: string): Outcome {
  return q.direction === 'forward' ? gradeMeaning(given, q.item.meaning) : gradeNumber(given, q.item.number);
}

/** Close answers (small typos) count as right. `accepted` holds misses the learner marked as right. */
export function examScore(answers: ExamAnswer[], accepted: Set<string> = new Set()): { correct: number; total: number } {
  const correct = answers.filter((a) => a.outcome !== 'wrong' || accepted.has(a.cardId)).length;
  return { correct, total: answers.length };
}
