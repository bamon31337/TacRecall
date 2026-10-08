export type ItemKind = 'signal' | 'code';

/** forward: number -> meaning. reverse: meaning -> number. */
export type Direction = 'forward' | 'reverse';
export const DIRECTIONS: readonly Direction[] = ['forward', 'reverse'];

export interface Category {
  id: string;
  name: string;
  kind: ItemKind;
}

export interface Lesson {
  id: string;
  title: string;
  body: string[];
  /** If set, the lesson is shown when one of these items is first taught, instead of at the very start. */
  relatedItemIds?: string[];
}

export interface Item {
  /** Namespaced, e.g. `bssa:signal:7A`. */
  id: string;
  agencyId: string;
  kind: ItemKind;
  /** Display number, e.g. `7A`. */
  number: string;
  base: number;
  variant: string | null;
  meaning: string;
  categoryId: string;
  /** Items sharing a base number, e.g. `bssa:signal:7`. */
  familyId: string;
  confusableWith: string[];
}

export interface Family {
  id: string;
  kind: ItemKind;
  base: number;
  itemIds: string[];
}

/** A learning chunk: a few families taught together. */
export interface Chunk {
  id: string;
  categoryId: string;
  itemIds: string[];
}

export interface Deck {
  agencyId: string;
  items: Item[];
  itemsById: Map<string, Item>;
  families: Map<string, Family>;
  categories: Category[];
  categoriesById: Map<string, Category>;
  /** Ordered curriculum for Learn mode. */
  chunks: Chunk[];
  /** Groups of item ids that are easy to mix up. */
  confusableGroups: string[][];
  lessons: Lesson[];
}

export interface AgencyConfig {
  id: string;
  shortName: string;
  fullName: string;
  state: string;
  kindLabels: Record<ItemKind, { singular: string; plural: string }>;
  buildDeck: () => Deck;
  /** URL of the item's picture, if the agency ships one. */
  imageFor: (item: Item) => string | undefined;
}

/** Another item with the same meaning on the other list (BSSA Signal 53 and Code 76 are both "Mental"). */
export function hasCrossKindTwin(deck: Deck, item: Item): boolean {
  return item.confusableWith.some((id) => {
    const o = deck.itemsById.get(id)!;
    return o.kind !== item.kind && o.meaning.toLowerCase() === item.meaning.toLowerCase();
  });
}

export function cardId(itemId: string, direction: Direction): string {
  return `${itemId}:${direction}`;
}

export function parseCardId(id: string): { itemId: string; direction: Direction } {
  const idx = id.lastIndexOf(':');
  return { itemId: id.slice(0, idx), direction: id.slice(idx + 1) as Direction };
}
