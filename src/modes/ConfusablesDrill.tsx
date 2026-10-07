import { useState } from 'react';
import type { Item } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { interleave, introducedItemIds } from '../srs/queue';
import { itemRecall } from '../srs/stats';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { introduceItems } from '../state/progress';
import { Button, LinkButton, Loading, PageHeader, Panel, pct } from '../ui/components';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

export function ConfusablesDrill() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <ConfusablesInner data={data} />;
}

function ConfusablesInner({ data }: { data: AgencyData }) {
  const { deck, agency, cards, cardList } = data;
  const [group, setGroup] = useState<Item[] | null>(null);
  const [queue, setQueue] = useState<string[] | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const now = new Date();

  const label = (i: Item) => `${agency.kindLabels[i.kind].singular} ${i.number}`;
  const reset = () => {
    setGroup(null);
    setQueue(null);
    setSummary(null);
  };

  if (summary && group) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Look-alikes" />
        <SessionDone data={data} summary={summary} title="Look-alikes drilled">
          <Button onClick={() => void start(group)}>Same set again</Button>
          <Button variant="secondary" onClick={reset}>
            Pick another set
          </Button>
          <LinkButton to="/drills" variant="ghost">
            Back to drills
          </LinkButton>
        </SessionDone>
      </div>
    );
  }

  async function start(items: Item[]) {
    await introduceItems(items);
    setSummary(null);
    setQueue(interleave(items.flatMap((i) => DIRECTIONS.map((d) => cardId(i.id, d)))));
  }

  if (group && queue) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Look-alikes" back="/drills" />
        <QuizRunner key={queue.join()} data={data} initialQueue={queue} mode="confusables" forceFormat="choice" pool={group} onFinish={setSummary} />
      </div>
    );
  }

  if (group) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Spot the difference" back="/drills" />
        <Panel>
          <ul className="flex flex-col gap-3">
            {group.map((i) => (
              <li key={i.id} className="flex items-baseline gap-3">
                <span className="w-24 shrink-0 font-mono font-bold text-amber-200">{label(i)}</span>
                <span className="text-lg text-white">{i.meaning}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <p className="text-sm text-slate-400">Say out loud what makes each one different, then quiz yourself.</p>
        <Button onClick={() => void start(group)}>Quiz me</Button>
        <Button variant="secondary" onClick={reset}>
          Pick another set
        </Button>
      </div>
    );
  }

  const introduced = introducedItemIds(cardList);
  const groups = deck.confusableGroups
    .filter((g) => g.some((id) => introduced.has(id)))
    .map((ids) => {
      const items = ids.map((id) => deck.itemsById.get(id)!);
      return { items, recall: items.reduce((s, i) => s + itemRecall(i, cards, now), 0) / items.length };
    })
    .sort((a, b) => a.recall - b.recall);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Look-alikes" back="/drills" />
      {!groups.length ? (
        <Panel className="text-center text-slate-300">Learn a few items first. Look-alike sets appear as you learn them.</Panel>
      ) : (
        <>
          <p className="text-sm text-slate-400">Weakest sets first.</p>
          <ul className="flex flex-col gap-2">
            {groups.map((g) => (
              <li key={g.items.map((i) => i.id).join()}>
                <button
                  type="button"
                  onClick={() => setGroup(g.items)}
                  className="w-full rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-left hover:border-slate-600"
                >
                  <span className="flex justify-between gap-2">
                    <span className="font-mono font-semibold text-white">{g.items.map(label).join(' · ')}</span>
                    <span className="text-sm text-slate-400">{pct(g.recall)}</span>
                  </span>
                  <span className="mt-1 block truncate text-sm text-slate-400">{g.items.map((i) => i.meaning).join(' / ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
