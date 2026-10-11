import type { Deck } from '../data/types';
import { introducedItemIds } from '../srs/queue';
import { itemRecall } from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import { Loading } from '../ui/components';
import { GroupDrill } from './GroupDrill';

/** Confusable groups that are not already a letter family. Families have their own drill. */
export function lookalikeGroups(deck: Deck): string[][] {
  const familyKeys = new Set(
    [...deck.families.values()].filter((f) => f.itemIds.length > 1).map((f) => [...f.itemIds].sort().join('|')),
  );
  return deck.confusableGroups.filter((ids) => !familyKeys.has([...ids].sort().join('|')));
}

export function ConfusablesDrill() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  const { deck, agency, cards, cardList } = data;
  const now = new Date();
  const introduced = introducedItemIds(cardList);
  const label = (id: string) => {
    const i = deck.itemsById.get(id)!;
    return `${agency.kindLabels[i.kind].singular} ${i.number}`;
  };

  const groups = lookalikeGroups(deck)
    .map((ids) => {
      const items = ids.map((id) => deck.itemsById.get(id)!);
      const started = items.filter((i) => introduced.has(i.id)).length;
      const recall = items.reduce((s, i) => s + itemRecall(i, cards, now), 0) / Math.max(1, items.length);
      return {
        key: ids.join(),
        items,
        heading: items.map((i) => label(i.id)).join(' · '),
        sub:
          items.map((i) => i.meaning).join(' / ') +
          (started === 0 ? ' · not started' : started < items.length ? ` · ${started} of ${items.length} started` : ''),
        started,
        recall,
        ready: started > 0,
      };
    })
    .sort((a, b) => Number(b.ready) - Number(a.ready) || (a.ready ? a.recall - b.recall : a.heading.localeCompare(b.heading)));

  return (
    <GroupDrill
      title="Look-alikes"
      empty="This deck has no look-alike sets."
      pickHint="Every look-alike set is listed. Ones you've started come first, weakest at the top. The quiz only asks items you've already met in Learn."
      groups={groups}
      mode="confusables"
    />
  );
}
