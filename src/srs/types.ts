import type { Card as FsrsCard, Rating } from 'ts-fsrs';
import type { Direction } from '../data/types';

export type AnswerFormat = 'choice' | 'typed' | 'match';
export type Outcome = 'correct' | 'close' | 'wrong';
export type StudyMode = 'review' | 'learn' | 'weak' | 'confusables' | 'families' | 'typed' | 'speed' | 'audio' | 'test' | 'exam';

export interface CardRecord {
  /** `${itemId}:${direction}` */
  id: string;
  agencyId: string;
  itemId: string;
  direction: Direction;
  introducedAt: Date;
  fsrs: FsrsCard;
}

export interface ReviewRecord {
  id?: number;
  agencyId: string;
  cardId: string;
  itemId: string;
  at: Date;
  outcome: Outcome;
  rating: Rating;
  format: AnswerFormat;
  mode: StudyMode;
  ms: number;
}
