import type { ReactNode } from 'react';
import type { AgencyData } from '../state/hooks';
import { Panel, pct } from '../ui/components';
import type { SessionSummary } from './QuizRunner';

export function SessionDone({ data, summary, title, children }: { data: AgencyData; summary: SessionSummary; title: string; children: ReactNode }) {
  const { deck, agency } = data;
  const accuracy = summary.answered ? summary.correct / summary.answered : 0;
  return (
    <div className="flex flex-col gap-4">
      <Panel className="text-center">
        <p className="text-4xl" aria-hidden>
          {accuracy >= 0.85 ? '🏅' : accuracy >= 0.6 ? '👍' : '💪'}
        </p>
        <h2 className="mt-2 text-xl font-bold text-white">{title}</h2>
        <p className="mt-1 text-slate-300">
          {summary.correct} of {summary.answered} answers correct ({pct(accuracy)})
        </p>
      </Panel>
      {summary.missedItemIds.length > 0 && (
        <Panel>
          <h3 className="mb-2 font-semibold text-white">Missed this session</h3>
          <ul className="space-y-1 text-sm">
            {summary.missedItemIds.map((id) => {
              const item = deck.itemsById.get(id)!;
              return (
                <li key={id} className="text-slate-300">
                  <span className="font-mono font-semibold text-white">
                    {agency.kindLabels[item.kind].singular} {item.number}
                  </span>{' '}
                  {item.meaning}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-500">These will come back sooner in your reviews.</p>
        </Panel>
      )}
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}
