import type { Deck } from './types';

/** Confusable groups that are not already a letter family. Families are shown on their own. */
export function lookalikeGroups(deck: Deck): string[][] {
  const familyKeys = new Set(
    [...deck.families.values()].filter((f) => f.itemIds.length > 1).map((f) => [...f.itemIds].sort().join('|')),
  );
  return deck.confusableGroups.filter((ids) => !familyKeys.has([...ids].sort().join('|')));
}
