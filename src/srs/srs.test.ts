import { describe, expect, it } from 'vitest';
import { Rating, State } from 'ts-fsrs';
import { getDeck } from '../agencies/registry';
import { gradeMeaning, gradeNumber } from './grading';
import { buildQuestion, pickDistractors } from './questions';
import { interleave, nextChunk, requeue } from './queue';
import { chooseFormat, clampDueToExam, newFsrsCard, parseExamDate, ratingFor, schedule, targetRetention } from './scheduler';
import { studyStreak, suggestedNewPerDay } from './stats';
import type { ReviewRecord } from './types';

const deck = getDeck('bssa');
const item = (id: string) => deck.itemsById.get(`bssa:${id}`)!;

describe('gradeMeaning', () => {
  it('accepts exact answers regardless of case and punctuation', () => {
    expect(gradeMeaning('registration CHECK', 'Registration check')).toBe('correct');
    expect(gradeMeaning('home at home', 'Home/At home')).toBe('correct');
  });

  it('treats typos as close', () => {
    expect(gradeMeaning('Registraton check', 'Registration check')).toBe('close');
    expect(gradeMeaning('Burgulary', 'Burglary')).toBe('close');
    expect(gradeMeaning('patroling', 'On patrol')).toBe('close');
  });

  it('rejects answers missing the distinguishing word', () => {
    expect(gradeMeaning('Burglary', 'Burglary in progress')).toBe('wrong');
    expect(gradeMeaning('Burglary in progress', 'Burglary')).toBe('wrong');
    expect(gradeMeaning('Out of service', 'In service')).toBe('wrong');
    expect(gradeMeaning('Theft', 'Robbery')).toBe('wrong');
  });

  it('applies simple synonyms', () => {
    expect(gradeMeaning('Return to headquarters', 'Return to HQ')).toBe('correct');
    expect(gradeMeaning('property damage hit and run', 'Property damage hit-skip')).toBe('correct');
  });

  it('rejects empty answers', () => {
    expect(gradeMeaning('   ', 'Fire')).toBe('wrong');
  });
});

describe('gradeNumber', () => {
  it('ignores case, spacing, and kind words', () => {
    expect(gradeNumber('7a', '7A')).toBe('correct');
    expect(gradeNumber('Signal 7 A', '7A')).toBe('correct');
    expect(gradeNumber('7', '7A')).toBe('wrong');
  });
});

describe('ratingFor', () => {
  it('maps outcomes and speed to ratings', () => {
    expect(ratingFor({ outcome: 'wrong', format: 'typed', direction: 'reverse', ms: 1000 })).toBe(Rating.Again);
    expect(ratingFor({ outcome: 'correct', format: 'typed', direction: 'reverse', ms: 2000 })).toBe(Rating.Easy);
    expect(ratingFor({ outcome: 'correct', format: 'typed', direction: 'reverse', ms: 6000 })).toBe(Rating.Good);
    expect(ratingFor({ outcome: 'correct', format: 'typed', direction: 'reverse', ms: 30000 })).toBe(Rating.Hard);
    expect(ratingFor({ outcome: 'close', format: 'typed', direction: 'forward', ms: 1000 })).toBe(Rating.Hard);
    expect(ratingFor({ outcome: 'wrong', format: 'typed', direction: 'forward', ms: 1000, overridden: true })).toBe(Rating.Hard);
  });

  it('never gives Easy for multiple choice', () => {
    expect(ratingFor({ outcome: 'correct', format: 'choice', direction: 'forward', ms: 500 })).toBe(Rating.Good);
  });
});

describe('scheduling', () => {
  const now = new Date(2026, 9, 7, 12);

  it('raises target retention close to the exam', () => {
    expect(targetRetention(now, null)).toBe(0.9);
    expect(targetRetention(now, parseExamDate('2026-10-15'))).toBe(0.95);
    expect(targetRetention(now, parseExamDate('2026-12-15'))).toBe(0.9);
  });

  it('caps due dates to the morning before the exam', () => {
    const exam = parseExamDate('2026-10-12')!;
    const card = { ...newFsrsCard(now), due: new Date(2026, 10, 1) };
    expect(clampDueToExam(card, now, exam).due).toEqual(new Date(2026, 9, 11, 6));
    const soon = { ...newFsrsCard(now), due: new Date(2026, 9, 8) };
    expect(clampDueToExam(soon, now, exam).due).toEqual(soon.due);
  });

  it('caps to exam morning when the eve has passed', () => {
    const lateNow = new Date(2026, 9, 11, 20);
    const exam = parseExamDate('2026-10-12')!;
    const card = { ...newFsrsCard(lateNow), due: new Date(2026, 10, 1) };
    expect(clampDueToExam(card, lateNow, exam).due).toEqual(new Date(2026, 9, 12));
  });

  it('schedules a reviewed card into the future', () => {
    let card = newFsrsCard(now);
    card = schedule(card, Rating.Good, now, null).card;
    expect(card.due.getTime()).toBeGreaterThan(now.getTime());
    expect(card.state).not.toBe(State.New);
  });

  it('uses multiple choice for new cards and typing for stable ones', () => {
    expect(chooseFormat(undefined, 'auto')).toBe('choice');
    const stable = { ...newFsrsCard(now), state: State.Review, stability: 10 };
    expect(chooseFormat(stable, 'auto')).toBe('typed');
    expect(chooseFormat(stable, 'choice')).toBe('choice');
  });
});

describe('questions', () => {
  it('builds four unique options with exactly one correct', () => {
    for (const it of deck.items) {
      for (const dir of ['forward', 'reverse'] as const) {
        const q = buildQuestion(deck, it, dir, 'choice');
        expect(q.options).toHaveLength(4);
        expect(q.options.filter((o) => o.correct)).toHaveLength(1);
        expect(new Set(q.options.map((o) => o.label.toLowerCase())).size).toBe(4);
      }
    }
  });

  it('prefers confusable distractors and stays within the same kind', () => {
    const d = pickDistractors(deck, item('code:12'), 'forward', 3);
    expect(d[0].id).toBe('bssa:code:12A');
    expect(d.every((x) => x.kind === 'code')).toBe(true);
  });

  it('never offers a same-meaning distractor', () => {
    const q = buildQuestion(deck, item('signal:53'), 'forward', 'choice');
    expect(q.options.filter((o) => o.label === 'Mental')).toHaveLength(1);
  });

  it('uses every pool member as a distractor and fills the rest from the deck', () => {
    const pool = ['signal:33', 'signal:35', 'signal:37'].map(item);
    const q = buildQuestion(deck, item('signal:33'), 'reverse', 'choice', Math.random, pool);
    expect(q.options).toHaveLength(4);
    expect(q.options.map((o) => o.label)).toEqual(expect.arrayContaining(['33', '35', '37']));
  });

  it('offers the other list\'s same-meaning number as a trap in reverse questions', () => {
    for (let n = 0; n < 20; n++) {
      const q = buildQuestion(deck, item('signal:53'), 'reverse', 'choice');
      expect(q.options.map((o) => o.label)).toContain('76');
      expect(q.options.find((o) => o.correct)?.label).toBe('53');
    }
  });
});

describe('queue', () => {
  it('keeps both directions of an item apart when possible', () => {
    const ids = ['a:1:forward', 'a:1:reverse', 'a:2:forward', 'a:2:reverse', 'a:3:forward', 'a:3:reverse'];
    for (let n = 0; n < 50; n++) {
      const out = interleave(ids);
      for (let i = 1; i < out.length; i++) {
        expect(out[i].split(':')[1]).not.toBe(out[i - 1].split(':')[1]);
      }
    }
  });

  it('requeues cards that come back soon', () => {
    expect(requeue(['a', 'b', 'c', 'd', 'e'], 'a', true)).toEqual(['b', 'c', 'd', 'a', 'e']);
    expect(requeue(['a', 'b'], 'a', true)).toEqual(['b', 'a']);
    expect(requeue(['a', 'b'], 'a', false)).toEqual(['b']);
  });

  it('starts the curriculum at the first chunk and skips introduced items', () => {
    const first = nextChunk(deck, new Set());
    expect(first?.itemIds.length).toBeGreaterThan(0);
    const after = nextChunk(deck, new Set(first!.itemIds));
    expect(after?.id).not.toBe(first?.id);
    expect(nextChunk(deck, new Set(deck.items.map((i) => i.id)))).toBeNull();
  });
});

describe('stats', () => {
  it('counts a streak that includes yesterday', () => {
    const now = new Date(2026, 9, 7, 9);
    const r = (d: Date) => ({ at: d }) as ReviewRecord;
    expect(studyStreak([r(new Date(2026, 9, 6)), r(new Date(2026, 9, 5))], now)).toBe(2);
    expect(studyStreak([r(new Date(2026, 9, 7)), r(new Date(2026, 9, 6))], now)).toBe(2);
    expect(studyStreak([r(new Date(2026, 9, 4))], now)).toBe(0);
  });

  it('paces new items to finish before the exam', () => {
    const now = new Date(2026, 9, 7);
    expect(suggestedNewPerDay(121, parseExamDate('2026-10-20'), now, 10)).toBe(13);
    expect(suggestedNewPerDay(121, null, now, 10)).toBe(10);
  });
});
