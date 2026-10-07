import type { Grade } from 'ts-fsrs';
import type { Direction, Item } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { newFsrsCard, parseExamDate, schedule } from '../srs/scheduler';
import type { AnswerFormat, CardRecord, Outcome, StudyMode } from '../srs/types';
import { db, type TacRecallDB } from './db';
import { loadSettings } from './settings';

function freshCard(item: Item, direction: Direction, now: Date): CardRecord {
  return {
    id: cardId(item.id, direction),
    agencyId: item.agencyId,
    itemId: item.id,
    direction,
    introducedAt: now,
    fsrs: newFsrsCard(now),
  };
}

/** Creates card records (both directions) for items that have never been introduced. */
export async function introduceItems(items: Item[], now = new Date(), database: TacRecallDB = db): Promise<void> {
  const ids = items.flatMap((i) => DIRECTIONS.map((d) => cardId(i.id, d)));
  const existing = new Set((await database.cards.bulkGet(ids)).filter(Boolean).map((c) => c!.id));
  const fresh = items.flatMap((i) => DIRECTIONS.map((d) => freshCard(i, d, now))).filter((c) => !existing.has(c.id));
  if (fresh.length) await database.cards.bulkAdd(fresh);
}

export interface AnswerInput {
  item: Item;
  direction: Direction;
  grade: Grade;
  outcome: Outcome;
  format: AnswerFormat;
  mode: StudyMode;
  ms: number;
}

/** Applies an answer to the card's FSRS state and logs it. Returns the updated card. */
export async function recordAnswer(input: AnswerInput, now = new Date(), database: TacRecallDB = db): Promise<CardRecord> {
  const settings = await loadSettings(database);
  const exam = parseExamDate(settings.examDate);
  const id = cardId(input.item.id, input.direction);
  return database.transaction('rw', database.cards, database.reviews, async () => {
    const current = (await database.cards.get(id)) ?? freshCard(input.item, input.direction, now);
    const updated: CardRecord = { ...current, fsrs: schedule(current.fsrs, input.grade, now, exam).card };
    await database.cards.put(updated);
    await database.reviews.add({
      agencyId: input.item.agencyId,
      cardId: id,
      itemId: input.item.id,
      at: now,
      outcome: input.outcome,
      rating: input.grade,
      format: input.format,
      mode: input.mode,
      ms: Math.round(input.ms),
    });
    return updated;
  });
}

export async function saveMnemonic(item: Item, text: string, database: TacRecallDB = db): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) await database.mnemonics.delete(item.id);
  else await database.mnemonics.put({ itemId: item.id, agencyId: item.agencyId, text: trimmed, updatedAt: new Date() });
}
