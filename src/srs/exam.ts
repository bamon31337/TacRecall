import type { Deck, Direction, Item } from '../data/types';
import { cardId, DIRECTIONS, parseCardId } from '../data/types';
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

export interface SavedExam {
  cardIds: string[];
  answers: { cardId: string; given: string; outcome: Outcome }[];
}

export function saveableExam(questions: ExamQuestion[], answers: ExamAnswer[]): SavedExam {
  return {
    cardIds: questions.map((q) => q.cardId),
    answers: answers.map(({ cardId: id, given, outcome }) => ({ cardId: id, given, outcome })),
  };
}

/** Rebuilds a saved exam against this deck. Null if it no longer matches (for example the deck changed). */
export function restoreExam(deck: Deck, saved: SavedExam): { questions: ExamQuestion[]; answers: ExamAnswer[] } | null {
  const questions: ExamQuestion[] = [];
  for (const id of saved.cardIds) {
    const { itemId, direction } = parseCardId(id);
    const item = deck.itemsById.get(itemId);
    if (!item) return null;
    questions.push({ item, direction, cardId: id });
  }
  if (!questions.length || saved.answers.length >= questions.length) return null;
  const answers: ExamAnswer[] = [];
  for (const [i, a] of saved.answers.entries()) {
    if (a.cardId !== questions[i].cardId) return null;
    answers.push({ ...questions[i], given: a.given, outcome: a.outcome });
  }
  return { questions, answers };
}

export function gradeExamAnswer(q: ExamQuestion, given: string): Outcome {
  return q.direction === 'forward' ? gradeMeaning(given, q.item.meaning) : gradeNumber(given, q.item.number);
}

/** Close answers (small typos) count as right. `accepted` holds misses the learner marked as right. */
export function examScore(answers: ExamAnswer[], accepted: Set<string> = new Set()): { correct: number; total: number } {
  const correct = answers.filter((a) => a.outcome !== 'wrong' || accepted.has(a.cardId)).length;
  return { correct, total: answers.length };
}
