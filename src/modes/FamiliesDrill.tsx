import { introducedItemIds } from '../srs/queue';
import { itemRecall } from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import { Loading } from '../ui/components';
import { GroupDrill } from './GroupDrill';

export function FamiliesDrill() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  const { deck, agency, cards, cardList } = data;
  const now = new Date();
  const introduced = introducedItemIds(cardList);

  const groups = [...deck.families.values()]
    .filter((f) => f.itemIds.length >= 2)
    .map((f) => {
      const items = f.itemIds.map((id) => deck.itemsById.get(id)!);
      const started = items.filter((i) => introduced.has(i.id)).length;
      const recall = items.reduce((s, i) => s + itemRecall(i, cards, now), 0) / Math.max(1, items.length);
      const numbers = items.map((i) => i.number).join(' · ');
      return {
        key: f.id,
        items,
        heading: `${agency.kindLabels[f.kind].singular} ${f.base} family`,
        sub: started === 0 ? `${numbers} · not started` : started < items.length ? `${numbers} · ${started} of ${items.length} started` : numbers,
        started,
        recall,
        ready: started > 0,
      };
    })
    .sort((a, b) => Number(b.ready) - Number(a.ready) || (a.ready ? a.recall - b.recall : a.heading.localeCompare(b.heading)));

  return (
    <GroupDrill
      title="Letter families"
      empty="This deck has no letter families."
      pickHint="Every letter family is listed. Ones you've started come first, weakest at the top. The quiz only asks items you've already met in Learn."
      groups={groups}
      mode="families"
    />
  );
}
