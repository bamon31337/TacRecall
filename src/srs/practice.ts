import { normalizeMeaning } from '../data/buildDeck';
import type { AgencyConfig, Deck, Item } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { shuffle, type Rng } from './questions';
import { interleave } from './queue';

/** mixed: one random direction per item. both: every item asked both ways. */
export type TestDirection = 'mixed' | 'forward' | 'reverse' | 'both';
export type TestType = 'auto' | 'choice' | 'typed' | 'match' | 'audio';

export interface TestSpec {
  /** Empty means every category. */
  categoryIds: string[];
  direction: TestDirection;
  type: TestType;
  /** Number of questions; 0 means everything in scope. */
  length: number;
  includeUnlearned: boolean;
}

export const FULL_TEST: TestSpec = { categoryIds: [], direction: 'mixed', type: 'auto', length: 0, includeUnlearned: true };

/** Short practice tests. Each one shows the answer after every question, unlike the final exam. */
export const TEST_PRESETS: { id: string; title: string; body: string; spec: TestSpec }[] = [
  {
    id: 'quick',
    title: 'Quick mix',
    body: 'Up to 25 questions from items you have already learned, either way. Multiple choice while an item is new, typing once you know it. The answer shows after each one.',
    spec: { categoryIds: [], direction: 'mixed', type: 'auto', length: 25, includeUnlearned: false },
  },
  {
    id: 'meaning',
    title: 'Write the meaning',
    body: 'Up to 25 questions from items you have already learned. You see the number and type the meaning, and the answer shows after each one.',
    spec: { categoryIds: [], direction: 'forward', type: 'typed', length: 25, includeUnlearned: false },
  },
  {
    id: 'number',
    title: 'Write the number',
    body: 'Up to 25 questions from items you have already learned. You see the meaning and type the number. The answer shows after each one.',
    spec: { categoryIds: [], direction: 'reverse', type: 'typed', length: 25, includeUnlearned: false },
  },
];

export type ScopePreset = 'all' | 'signal' | 'code' | 'pick';

/** Turns a saved category list back into the builder’s All / Signals / Codes / Pick control. */
export function inferScope(deck: Deck, categoryIds: string[]): { preset: ScopePreset; picked: string[] } {
  if (!categoryIds.length) return { preset: 'all', picked: [] };
  for (const kind of ['signal', 'code'] as const) {
    const ids = deck.categories.filter((c) => c.kind === kind).map((c) => c.id);
    if (ids.length === categoryIds.length && ids.every((id) => categoryIds.includes(id))) return { preset: kind, picked: [] };
  }
  return { preset: 'pick', picked: categoryIds };
}

/** Drops a stored spec that doesn’t match this deck. */
export function sanitizeSpec(deck: Deck, raw: Partial<TestSpec> | null | undefined): TestSpec | null {
  if (!raw) return null;
  if (!DIRS.includes(raw.direction as TestDirection) || !TYPES.includes(raw.type as TestType)) return null;
  const n = Number(raw.length);
  return {
    categoryIds: (raw.categoryIds ?? []).filter((id) => deck.categoriesById.has(id)),
    direction: raw.direction as TestDirection,
    type: raw.type as TestType,
    length: Number.isFinite(n) && n > 0 ? Math.floor(n) : 0,
    includeUnlearned: raw.includeUnlearned !== false,
  };
}

const DIR_LABEL: Record<TestDirection, string> = {
  mixed: 'either way',
  both: 'both ways',
  forward: 'number → meaning',
  reverse: 'meaning → number',
};

const TYPE_LABEL: Record<TestType, string> = {
  auto: 'mixed questions',
  choice: 'multiple choice',
  typed: 'typing',
  match: 'matching',
  audio: 'audio',
};

/** One line for a saved setup: “Codes, 25 questions, either way, typing”. */
export function describeTest(deck: Deck, agency: AgencyConfig, spec: TestSpec): string {
  const n = spec.length ? `${spec.length} questions` : 'every item';
  return `${describeScope(deck, agency, spec.categoryIds)}, ${n}, ${DIR_LABEL[spec.direction]}, ${TYPE_LABEL[spec.type]}`;
}

const DIRS: TestDirection[] = ['mixed', 'forward', 'reverse', 'both'];
const TYPES: TestType[] = ['auto', 'choice', 'typed', 'match', 'audio'];

export function encodeSpec(spec: TestSpec): string {
  const p = new URLSearchParams({
    dir: spec.direction,
    type: spec.type,
    n: String(spec.length),
    unlearned: spec.includeUnlearned ? '1' : '0',
  });
  if (spec.categoryIds.length) p.set('cats', spec.categoryIds.join(','));
  return p.toString();
}

export function decodeSpec(params: URLSearchParams, deck: Deck): TestSpec {
  const dir = params.get('dir') as TestDirection;
  const type = params.get('type') as TestType;
  const n = Number(params.get('n'));
  return {
    categoryIds: (params.get('cats') ?? '').split(',').filter((id) => deck.categoriesById.has(id)),
    direction: DIRS.includes(dir) ? dir : FULL_TEST.direction,
    type: TYPES.includes(type) ? type : FULL_TEST.type,
    length: Number.isFinite(n) && n > 0 ? Math.floor(n) : 0,
    includeUnlearned: params.get('unlearned') !== '0',
  };
}

export function itemsInScope(deck: Deck, spec: TestSpec, introduced: Set<string>): Item[] {
  return deck.items.filter(
    (i) => (!spec.categoryIds.length || spec.categoryIds.includes(i.categoryId)) && (spec.includeUnlearned || introduced.has(i.id)),
  );
}

/** Card ids to ask, in order. Matching tests use only the forward card of each item. */
export function buildTestQueue(deck: Deck, spec: TestSpec, introduced: Set<string>, rng: Rng = Math.random): string[] {
  const items = shuffle(itemsInScope(deck, spec, introduced), rng);
  const both = spec.direction === 'both' && spec.type !== 'match';
  const itemCount = spec.length ? Math.min(items.length, both ? Math.ceil(spec.length / 2) : spec.length) : items.length;
  const picked = items.slice(0, itemCount);
  if (spec.type === 'match') return picked.map((i) => cardId(i.id, 'forward'));
  if (both) return interleave(picked.flatMap((i) => DIRECTIONS.map((d) => cardId(i.id, d))), rng);
  return picked.map((i) => {
    const d = spec.direction === 'forward' || spec.direction === 'reverse' ? spec.direction : DIRECTIONS[Math.floor(rng() * 2)];
    return cardId(i.id, d);
  });
}

/** Splits items into matching boards, never putting two items with the same meaning on one board. */
export function matchGroups(items: Item[], size = 5): Item[][] {
  const groups: Item[][] = [];
  for (const item of items) {
    const key = normalizeMeaning(item.meaning);
    const fit = groups.find((g) => g.length < size && !g.some((o) => normalizeMeaning(o.meaning) === key));
    if (fit) fit.push(item);
    else groups.push([item]);
  }
  return groups;
}

/** "All items", "Signals", one category name, or "3 categories". */
export function describeScope(deck: Deck, agency: AgencyConfig, categoryIds: string[]): string {
  const all = deck.categories.map((c) => c.id);
  const ids = categoryIds.length ? categoryIds : all;
  if (ids.length === all.length) return 'All items';
  for (const kind of ['signal', 'code'] as const) {
    const ofKind = deck.categories.filter((c) => c.kind === kind).map((c) => c.id);
    if (ids.length === ofKind.length && ofKind.every((id) => ids.includes(id))) return agency.kindLabels[kind].plural;
  }
  if (ids.length === 1) return deck.categoriesById.get(ids[0])!.name;
  return `${ids.length} categories`;
}
