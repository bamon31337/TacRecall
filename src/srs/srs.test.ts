import { describe, expect, it } from 'vitest';
import { Rating, State } from 'ts-fsrs';
import { getDeck } from '../agencies/registry';
import { gradeMeaning, gradeNumber } from './grading';
import { buildQuestion, pickDistractors } from './questions';
import { comesBackSoon, interleave, nextChunk, requeue } from './queue';
import { chooseFormat, clampDueToExam, newFsrsCard, parseExamDate, ratingFor, schedule, targetRetention } from './scheduler';
import { cardLevel, isSolid, masteryBreakdown, masteryLevel, reviewForecast, solidCount, studyStreak } from './stats';
import type { CardRecord, ReviewRecord } from './types';
import { buildTestQueue, decodeSpec, describeScope, describeTest, encodeSpec, FULL_TEST, inferScope, matchGroups, sanitizeSpec, type TestSpec } from './practice';
import { buildExam, examScore, gradeExamAnswer, restoreExam, saveableExam } from './exam';
import { bssa } from '../agencies/bssa';
import { cardId, parseCardId } from '../data/types';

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
    expect(gradeMeaning('dead on arrival', 'DOA')).toBe('correct');
    expect(gradeMeaning('canine unit', 'K9 unit')).toBe('correct');
    expect(gradeMeaning('K-9 unit', 'K9 unit')).toBe('correct');
    expect(gradeMeaning('hazardous materials incident', 'Hazmat incident')).toBe('correct');
    expect(gradeMeaning('evidence tech', 'Evidence technician')).toBe('correct');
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

  it('never gives Easy for multiple choice or matching', () => {
    expect(ratingFor({ outcome: 'correct', format: 'choice', direction: 'forward', ms: 500 })).toBe(Rating.Good);
    expect(ratingFor({ outcome: 'correct', format: 'match', direction: 'forward', ms: 0 })).toBe(Rating.Good);
  });

  it('caps the rating at Hard after peeking at the memory hook', () => {
    expect(ratingFor({ outcome: 'correct', format: 'typed', direction: 'reverse', ms: 2000, usedHint: true })).toBe(Rating.Hard);
    expect(ratingFor({ outcome: 'wrong', format: 'typed', direction: 'reverse', ms: 2000, usedHint: true })).toBe(Rating.Again);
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

  it('splits due cards into ready now and later today', () => {
    const now = new Date(2026, 9, 7, 12);
    const card = (due: Date) => ({ fsrs: { ...newFsrsCard(now), due } }) as CardRecord;
    const f = reviewForecast(
      [
        card(new Date(2026, 9, 7, 11)),
        card(new Date(2026, 9, 7, 12, 1)),
        card(new Date(2026, 9, 7, 12, 10)),
        card(new Date(2026, 9, 7, 18)),
        card(new Date(2026, 9, 9)),
      ],
      now,
    );
    expect(f.readyNow).toBe(2);
    expect(f.laterToday).toBe(2);
    expect(f.nextAt).toEqual(new Date(2026, 9, 7, 12, 10));
  });

  it('brings a miss back in the same sitting and leaves a correct first answer for later today', () => {
    const now = new Date(2026, 9, 7, 12);
    const asCard = (fsrs: CardRecord['fsrs']) => ({ fsrs }) as CardRecord;
    const good = asCard(schedule(newFsrsCard(now), Rating.Good, now, null).card);
    const again = asCard(schedule(newFsrsCard(now), Rating.Again, now, null).card);
    expect(comesBackSoon(again, now)).toBe(true);
    expect(comesBackSoon(good, now)).toBe(false);
    expect(reviewForecast([good], now)).toMatchObject({ readyNow: 0, laterToday: 1 });
  });

  it('requires both directions before an item is familiar or strong', () => {
    const it = item('code:2');
    const now = new Date();
    const map = new Map<string, CardRecord>();
    expect(masteryLevel(it, map)).toBe('new');

    const learning = { ...newFsrsCard(now), state: State.Learning };
    map.set(cardId(it.id, 'forward'), { id: cardId(it.id, 'forward'), agencyId: it.agencyId, itemId: it.id, direction: 'forward', introducedAt: now, fsrs: learning } as CardRecord);
    map.set(cardId(it.id, 'reverse'), { id: cardId(it.id, 'reverse'), agencyId: it.agencyId, itemId: it.id, direction: 'reverse', introducedAt: now, fsrs: learning } as CardRecord);
    expect(masteryLevel(it, map)).toBe('learning');
    expect(isSolid(masteryLevel(it, map))).toBe(false);

    const review = { ...newFsrsCard(now), state: State.Review, stability: 8 };
    map.set(cardId(it.id, 'forward'), { ...map.get(cardId(it.id, 'forward'))!, fsrs: review });
    expect(masteryLevel(it, map)).toBe('learning'); // reverse still learning

    map.set(cardId(it.id, 'reverse'), { ...map.get(cardId(it.id, 'reverse'))!, fsrs: review });
    expect(masteryLevel(it, map)).toBe('familiar');
    expect(isSolid('familiar')).toBe(true);

    const strong = { ...review, stability: 25 };
    map.set(cardId(it.id, 'forward'), { ...map.get(cardId(it.id, 'forward'))!, fsrs: strong });
    map.set(cardId(it.id, 'reverse'), { ...map.get(cardId(it.id, 'reverse'))!, fsrs: strong });
    expect(masteryLevel(it, map)).toBe('strong');
  });

  it('does not count one Learn sitting as solid', () => {
    const it = item('code:4');
    let t = new Date(2026, 9, 10, 9);
    const map = new Map<string, CardRecord>();
    for (const d of ['forward', 'reverse'] as const) {
      let fsrs = schedule(newFsrsCard(t), Rating.Good, t, null).card;
      t = new Date(t.getTime() + 3 * 60_000);
      fsrs = schedule(fsrs, Rating.Good, t, null).card;
      expect(fsrs.state).toBe(State.Review);
      expect(cardLevel({ fsrs } as CardRecord)).toBe('learning');
      map.set(cardId(it.id, d), { id: cardId(it.id, d), itemId: it.id, fsrs } as CardRecord);
    }
    expect(masteryLevel(it, map)).toBe('learning');

    // A successful review once the card comes due, days later, makes it familiar.
    for (const d of ['forward', 'reverse'] as const) {
      const c = map.get(cardId(it.id, d))!;
      map.set(c.id, { ...c, fsrs: schedule(c.fsrs, Rating.Good, c.fsrs.due, null).card });
    }
    expect(masteryLevel(it, map)).toBe('familiar');
  });

  it('treats a card that was created but never answered as new', () => {
    const it = item('code:6');
    const now = new Date();
    const map = new Map<string, CardRecord>();
    map.set(cardId(it.id, 'forward'), { id: cardId(it.id, 'forward'), fsrs: newFsrsCard(now) } as CardRecord);
    expect(masteryLevel(it, map)).toBe('new');
    map.set(cardId(it.id, 'reverse'), { id: cardId(it.id, 'reverse'), fsrs: { ...newFsrsCard(now), state: State.Learning } } as CardRecord);
    expect(masteryLevel(it, map)).toBe('learning');
  });

  it('summarizes mastery counts across a set of items', () => {
    const now = new Date();
    const a = item('code:2');
    const b = item('code:4');
    const map = new Map<string, CardRecord>();
    const review = { ...newFsrsCard(now), state: State.Review, stability: 6 };
    for (const d of ['forward', 'reverse'] as const) {
      map.set(cardId(a.id, d), { id: cardId(a.id, d), agencyId: a.agencyId, itemId: a.id, direction: d, introducedAt: now, fsrs: review } as CardRecord);
    }
    const counts = masteryBreakdown([a, b], map);
    expect(counts).toEqual({ new: 1, learning: 0, familiar: 1, strong: 0 });
    expect(solidCount(counts)).toBe(1);
  });
});

describe('practice tests', () => {
  const none = new Set<string>();

  it('round-trips a test spec through the URL', () => {
    const spec: TestSpec = { categoryIds: ['code-traffic'], direction: 'reverse', type: 'typed', length: 25, includeUnlearned: false };
    expect(decodeSpec(new URLSearchParams(encodeSpec(spec)), deck)).toEqual(spec);
    expect(decodeSpec(new URLSearchParams(''), deck)).toEqual(FULL_TEST);
  });

  it('asks every item once in a full test', () => {
    const q = buildTestQueue(deck, FULL_TEST, none);
    expect(q).toHaveLength(deck.items.length);
    expect(new Set(q.map((id) => parseCardId(id).itemId)).size).toBe(deck.items.length);
  });

  it('respects scope, direction, length, and the learned-only filter', () => {
    const spec = { ...FULL_TEST, categoryIds: ['sig-status'], direction: 'reverse' as const, length: 4 };
    const q = buildTestQueue(deck, spec, none);
    expect(q).toHaveLength(4);
    for (const id of q) {
      const { itemId, direction } = parseCardId(id);
      expect(direction).toBe('reverse');
      expect(deck.itemsById.get(itemId)!.categoryId).toBe('sig-status');
    }
    const learned = new Set(['bssa:signal:33', 'bssa:code:2']);
    expect(buildTestQueue(deck, { ...FULL_TEST, includeUnlearned: false }, learned).map((id) => parseCardId(id).itemId).sort()).toEqual(
      [...learned].sort(),
    );
  });

  it('asks both directions when requested, counting length in questions', () => {
    const q = buildTestQueue(deck, { ...FULL_TEST, direction: 'both', length: 10 }, none);
    expect(q).toHaveLength(10);
    expect(new Set(q.map((id) => parseCardId(id).itemId)).size).toBe(5);
  });

  it('never puts two items with the same meaning on one matching board', () => {
    const groups = matchGroups([item('signal:53'), item('code:76'), item('code:2'), item('code:4')], 5);
    for (const g of groups) expect(new Set(g.map((i) => i.meaning)).size).toBe(g.length);
    expect(groups.flat()).toHaveLength(4);
  });

  it('builds a final exam with every item once in the chosen direction', () => {
    const q = buildExam(deck, 'forward');
    expect(q).toHaveLength(deck.items.length);
    expect(new Set(q.map((x) => x.item.id)).size).toBe(deck.items.length);
    expect(q.every((x) => x.direction === 'forward' && x.cardId === cardId(x.item.id, 'forward'))).toBe(true);
    expect(new Set(buildExam(deck, 'mixed').map((x) => x.direction)).size).toBe(2);
  });

  it('saves and restores an exam in progress', () => {
    const questions = buildExam(deck, 'mixed');
    const answers = questions.slice(0, 3).map((q) => ({ ...q, given: 'x', outcome: gradeExamAnswer(q, 'x') }));
    const restored = restoreExam(deck, JSON.parse(JSON.stringify(saveableExam(questions, answers))));
    expect(restored?.questions.map((q) => q.cardId)).toEqual(questions.map((q) => q.cardId));
    expect(restored?.answers.map((a) => [a.cardId, a.given, a.outcome])).toEqual(answers.map((a) => [a.cardId, 'x', a.outcome]));
    // Fully answered, or out of step with the deck: nothing to resume.
    expect(restoreExam(deck, saveableExam(questions, questions.map((q) => ({ ...q, given: '', outcome: 'wrong' as const }))))).toBeNull();
    expect(restoreExam(deck, { cardIds: ['bssa:signal:999:forward'], answers: [] })).toBeNull();
  });

  it('scores the exam with typos accepted and learner overrides', () => {
    const [a, b, c] = buildExam(deck, 'forward');
    const answers = [
      { ...a, given: a.item.meaning, outcome: gradeExamAnswer(a, a.item.meaning) },
      { ...b, given: 'zzz', outcome: gradeExamAnswer(b, 'zzz') },
      { ...c, given: '', outcome: gradeExamAnswer(c, '') },
    ];
    expect(answers.map((x) => x.outcome)).toEqual(['correct', 'wrong', 'wrong']);
    expect(examScore(answers)).toEqual({ correct: 1, total: 3 });
    expect(examScore(answers, new Set([b.cardId]))).toEqual({ correct: 2, total: 3 });
    expect(gradeExamAnswer({ ...a, item: item('code:12'), direction: 'forward' }, 'Burgulary')).toBe('close');
  });

  it('describes scopes in plain words', () => {
    expect(describeScope(deck, bssa, [])).toBe('All items');
    expect(describeScope(deck, bssa, deck.categories.filter((c) => c.kind === 'code').map((c) => c.id))).toBe('Codes');
    expect(describeScope(deck, bssa, ['code-traffic'])).toBe('Traffic & Vehicles');
  });

  it('restores a saved spec and ignores one from another deck', () => {
    const spec: TestSpec = { categoryIds: ['code-traffic'], direction: 'reverse', type: 'typed', length: 25, includeUnlearned: false };
    expect(sanitizeSpec(deck, spec)).toEqual(spec);
    expect(sanitizeSpec(deck, { ...spec, categoryIds: ['nope'], direction: 'sideways' as TestSpec['direction'] })).toBeNull();
    expect(inferScope(deck, [])).toEqual({ preset: 'all', picked: [] });
    expect(inferScope(deck, deck.categories.filter((c) => c.kind === 'signal').map((c) => c.id)).preset).toBe('signal');
    expect(inferScope(deck, ['code-traffic'])).toEqual({ preset: 'pick', picked: ['code-traffic'] });
    expect(describeTest(deck, bssa, spec)).toBe('Traffic & Vehicles, 25 questions, meaning → number, typing');
  });
});
