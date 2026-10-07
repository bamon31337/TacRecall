import type { Category, Chunk, Deck, Family, Item, ItemKind, Lesson } from './types';

export interface DeckSource {
  kind: ItemKind;
  /** Raw `number -> meaning` map, e.g. `{ "7A": "Stolen file check" }`. */
  entries: Record<string, string>;
}

export interface ItemRef {
  kind: ItemKind;
  number: string;
}

export interface DeckOverrides {
  categories: Category[];
  /** Category per family base number, per kind. Every base must be mapped. */
  categoryByBase: Record<ItemKind, Record<number, string>>;
  /** Curriculum order of category ids for Learn mode. */
  categoryOrder: string[];
  /** Extra confusable groups beyond family siblings and identical meanings. */
  confusableGroups: ItemRef[][];
  lessons: Lesson[];
  maxChunkSize?: number;
}

export function parseNumber(raw: string): { base: number; variant: string | null } {
  const m = /^(\d+)([A-Z]*)$/i.exec(raw.trim());
  if (!m) throw new Error(`Unrecognized item number: ${raw}`);
  return { base: Number(m[1]), variant: m[2] ? m[2].toUpperCase() : null };
}

export function itemId(agencyId: string, kind: ItemKind, number: string): string {
  return `${agencyId}:${kind}:${number.toUpperCase()}`;
}

export function familyId(agencyId: string, kind: ItemKind, base: number): string {
  return `${agencyId}:${kind}:${base}`;
}

export function normalizeMeaning(meaning: string): string {
  return meaning.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function compareItems(a: Item, b: Item): number {
  if (a.kind !== b.kind) return a.kind === 'signal' ? -1 : 1;
  if (a.base !== b.base) return a.base - b.base;
  return (a.variant ?? '').localeCompare(b.variant ?? '');
}

export function buildDeckFromSources(agencyId: string, sources: DeckSource[], overrides: DeckOverrides): Deck {
  const categoriesById = new Map(overrides.categories.map((c) => [c.id, c]));
  const items: Item[] = [];

  for (const source of sources) {
    for (const [number, meaning] of Object.entries(source.entries)) {
      const { base, variant } = parseNumber(number);
      const categoryId = overrides.categoryByBase[source.kind][base];
      if (!categoryId || !categoriesById.has(categoryId)) {
        throw new Error(`No category for ${agencyId} ${source.kind} ${number}`);
      }
      items.push({
        id: itemId(agencyId, source.kind, number),
        agencyId,
        kind: source.kind,
        number: number.toUpperCase(),
        base,
        variant,
        meaning: meaning.trim(),
        categoryId,
        familyId: familyId(agencyId, source.kind, base),
        confusableWith: [],
      });
    }
  }
  items.sort(compareItems);
  const itemsById = new Map(items.map((i) => [i.id, i]));

  const families = new Map<string, Family>();
  for (const item of items) {
    let fam = families.get(item.familyId);
    if (!fam) {
      fam = { id: item.familyId, kind: item.kind, base: item.base, itemIds: [] };
      families.set(fam.id, fam);
    }
    fam.itemIds.push(item.id);
  }

  const groups: string[][] = [];
  for (const fam of families.values()) if (fam.itemIds.length > 1) groups.push([...fam.itemIds]);

  const byMeaning = new Map<string, string[]>();
  for (const item of items) {
    const key = normalizeMeaning(item.meaning);
    byMeaning.set(key, [...(byMeaning.get(key) ?? []), item.id]);
  }
  for (const ids of byMeaning.values()) if (ids.length > 1) groups.push(ids);

  for (const refs of overrides.confusableGroups) {
    const ids = refs.map((r) => {
      const id = itemId(agencyId, r.kind, r.number);
      if (!itemsById.has(id)) throw new Error(`Confusable group references unknown item ${id}`);
      return id;
    });
    groups.push(ids);
  }

  const seen = new Set<string>();
  const confusableGroups = groups.filter((g) => {
    const key = [...g].sort().join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  for (const group of confusableGroups) {
    for (const id of group) {
      const item = itemsById.get(id)!;
      for (const other of group) {
        if (other !== id && !item.confusableWith.includes(other)) item.confusableWith.push(other);
      }
    }
  }

  const chunks = buildChunks(items, families, overrides.categoryOrder, overrides.maxChunkSize ?? 5);

  return {
    agencyId,
    items,
    itemsById,
    families,
    categories: overrides.categories,
    categoriesById,
    chunks,
    confusableGroups,
    lessons: overrides.lessons,
  };
}

function buildChunks(items: Item[], families: Map<string, Family>, categoryOrder: string[], maxSize: number): Chunk[] {
  const chunks: Chunk[] = [];
  const famsByCategory = new Map<string, Family[]>();
  for (const fam of families.values()) {
    const cat = items.find((i) => i.id === fam.itemIds[0])!.categoryId;
    famsByCategory.set(cat, [...(famsByCategory.get(cat) ?? []), fam]);
  }

  const order = [...categoryOrder, ...[...famsByCategory.keys()].filter((c) => !categoryOrder.includes(c))];
  for (const cat of order) {
    const fams = (famsByCategory.get(cat) ?? []).sort((a, b) => a.base - b.base);
    let current: string[] = [];
    const flush = () => {
      if (current.length) chunks.push({ id: `${cat}#${chunks.length}`, categoryId: cat, itemIds: current });
      current = [];
    };
    for (const fam of fams) {
      if (current.length && current.length + fam.itemIds.length > maxSize) flush();
      current.push(...fam.itemIds);
      if (current.length >= maxSize) flush();
    }
    flush();
  }
  return chunks;
}
