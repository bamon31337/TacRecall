import { describe, expect, it } from 'vitest';
import { AGENCIES, getDeck } from '../agencies/registry';
import { lookalikeGroups } from '../modes/ConfusablesDrill';
import { parseNumber } from './buildDeck';
import { cardId, parseCardId } from './types';

const deck = getDeck('bssa');

describe('BSSA deck', () => {
  it('has 53 signals and 68 codes', () => {
    expect(deck.items.filter((i) => i.kind === 'signal')).toHaveLength(53);
    expect(deck.items.filter((i) => i.kind === 'code')).toHaveLength(68);
  });

  it('follows the odd = signal, even = code rule', () => {
    for (const item of deck.items) {
      expect(item.base % 2 === 1).toBe(item.kind === 'signal');
    }
  });

  it('namespaces ids by agency and kind', () => {
    const item = deck.itemsById.get('bssa:signal:7A');
    expect(item?.meaning).toBe('Stolen file check');
    expect(item?.familyId).toBe('bssa:signal:7');
    expect(deck.items.every((i) => i.id.startsWith('bssa:'))).toBe(true);
  });

  it('groups letter variants into families', () => {
    expect(deck.families.get('bssa:code:28')?.itemIds).toEqual([
      'bssa:code:28',
      'bssa:code:28A',
      'bssa:code:28B',
      'bssa:code:28C',
      'bssa:code:28D',
    ]);
  });

  it('flags identical meanings across kinds as confusable', () => {
    expect(deck.itemsById.get('bssa:signal:53')?.confusableWith).toContain('bssa:code:76');
    expect(deck.itemsById.get('bssa:code:76')?.confusableWith).toContain('bssa:signal:53');
  });

  it('keeps look-alikes distinct from letter families', () => {
    const groups = lookalikeGroups(deck);
    const familyKeys = new Set(
      [...deck.families.values()].filter((f) => f.itemIds.length > 1).map((f) => [...f.itemIds].sort().join('|')),
    );
    for (const ids of groups) expect(familyKeys.has([...ids].sort().join('|'))).toBe(false);
    expect(groups.some((ids) => ids.includes('bssa:code:28'))).toBe(false);
    expect(groups.some((ids) => ids.includes('bssa:signal:53') && ids.includes('bssa:code:76'))).toBe(true);
    expect(groups.some((ids) => ids.includes('bssa:signal:7') && ids.includes('bssa:signal:11A'))).toBe(true);
  });

  it('includes manual confusable groups', () => {
    expect(deck.itemsById.get('bssa:signal:33')?.confusableWith).toEqual(
      expect.arrayContaining(['bssa:signal:35', 'bssa:signal:37']),
    );
  });

  it('assigns every item a category of the matching kind', () => {
    for (const item of deck.items) {
      expect(deck.categoriesById.get(item.categoryId)?.kind).toBe(item.kind);
    }
  });

  it('covers every item exactly once in the curriculum, keeping families together', () => {
    const all = deck.chunks.flatMap((c) => c.itemIds);
    expect(new Set(all).size).toBe(deck.items.length);
    expect(all).toHaveLength(deck.items.length);
    for (const chunk of deck.chunks) {
      const fams = new Set(chunk.itemIds.map((id) => deck.itemsById.get(id)!.familyId));
      for (const f of fams) {
        for (const member of deck.families.get(f)!.itemIds) expect(chunk.itemIds).toContain(member);
      }
    }
  });

  it('has a picture for every item', () => {
    const missing = deck.items.filter((i) => !AGENCIES[0].imageFor(i)).map((i) => i.id);
    expect(missing).toEqual([]);
  });

  it('keeps chunks small unless a single family is larger', () => {
    for (const chunk of deck.chunks) {
      const fams = new Set(chunk.itemIds.map((id) => deck.itemsById.get(id)!.familyId));
      if (fams.size > 1) expect(chunk.itemIds.length).toBeLessThanOrEqual(5);
    }
  });
});

describe('registry', () => {
  it('ships BSSA as the only agency', () => {
    expect(AGENCIES.map((a) => a.id)).toEqual(['bssa']);
    expect(AGENCIES[0].fullName).toBe('Buckeye State Sheriffs Association');
  });
});

describe('helpers', () => {
  it('parses numbers with and without variants', () => {
    expect(parseNumber('65F')).toEqual({ base: 65, variant: 'F' });
    expect(parseNumber('99')).toEqual({ base: 99, variant: null });
  });

  it('round-trips card ids', () => {
    const id = cardId('bssa:signal:7A', 'reverse');
    expect(id).toBe('bssa:signal:7A:reverse');
    expect(parseCardId(id)).toEqual({ itemId: 'bssa:signal:7A', direction: 'reverse' });
  });
});
