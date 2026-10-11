import type { ReactNode } from 'react';
import type { AgencyData } from '../state/hooks';
import { Panel, pct, ProgressBar, Section } from '../ui/components';
import type { SessionSummary } from './QuizRunner';

/** Score per category, weakest first. */
export function CategoryBreakdown({ data, results }: { data: AgencyData; results: { itemId: string; correct: boolean }[] }) {
  const { deck } = data;
  const byCategory = deck.categories
    .map((category) => {
      const rs = results.filter((r) => deck.itemsById.get(r.itemId)!.categoryId === category.id);
      return { category, total: rs.length, correct: rs.filter((r) => r.correct).length };
    })
    .filter((c) => c.total > 0)
    .sort((a, b) => a.correct / a.total - b.correct / b.total);
  if (byCategory.length < 2) return null;
  return (
    <Section title="By category" right="weakest first">
      <ul className="flex flex-col gap-3">
        {byCategory.map((c) => (
          <li key={c.category.id}>
            <div className="mb-1 flex justify-between gap-2 text-sm">
              <span className="text-ink">{c.category.name}</span>
              <span className="font-mono text-muted">
                {c.correct}/{c.total}
              </span>
            </div>
            <ProgressBar value={c.correct / c.total} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function SessionDone({
  data,
  summary,
  title,
  note,
  breakdown = false,
  children,
}: {
  data: AgencyData;
  summary: SessionSummary;
  title: string;
  note?: string;
  /** Show the score per category (for tests). */
  breakdown?: boolean;
  children: ReactNode;
}) {
  const { deck, agency } = data;
  const accuracy = summary.answered ? summary.correct / summary.answered : 0;

  return (
    <div className="flex flex-col gap-5">
      <Panel>
        <p className="label">{title}</p>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="font-mono text-5xl font-semibold text-ink">{pct(accuracy)}</span>
          <span className="text-muted">
            {summary.correct} of {summary.answered} correct
          </span>
        </div>
        <ProgressBar value={accuracy} className="mt-3" />
        {note && <p className="mt-3 text-sm text-muted">{note}</p>}
      </Panel>

      {breakdown && <CategoryBreakdown data={data} results={summary.results} />}

      {summary.missedItemIds.length > 0 && (
        <Section title="Missed" right={`${summary.missedItemIds.length}`}>
          <ul className="divide-y divide-line text-sm">
            {summary.missedItemIds.map((id) => {
              const item = deck.itemsById.get(id)!;
              return (
                <li key={id} className="flex gap-3 py-1.5">
                  <span className="w-24 shrink-0 font-mono font-semibold text-ink">
                    {agency.kindLabels[item.kind].singular} {item.number}
                  </span>
                  <span className="text-muted">{item.meaning}</span>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}
