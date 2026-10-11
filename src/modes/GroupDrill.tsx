import { useState } from 'react';
import type { Item } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { interleave, introducedItemIds } from '../srs/queue';
import type { StudyMode } from '../srs/types';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { Button, LinkButton, Loading, PageHeader, Panel } from '../ui/components';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

export interface DrillGroup {
  key: string;
  items: Item[];
  heading: string;
  sub: string;
  /** False when nothing in the set has been started, so it can be listed but not quizzed yet. */
  ready?: boolean;
}

/** Pick a small set, study the differences, then quiz only items already started in Learn. */
export function GroupDrill({
  title,
  empty,
  pickHint = 'Weakest sets first.',
  groups,
  mode,
  forceFormat = 'choice',
  doneTitle,
}: {
  title: string;
  empty: string;
  pickHint?: string;
  groups: DrillGroup[];
  mode: StudyMode;
  forceFormat?: 'choice' | 'typed';
  doneTitle?: string;
}) {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return (
    <GroupDrillInner
      data={data}
      title={title}
      empty={empty}
      pickHint={pickHint}
      groups={groups}
      mode={mode}
      forceFormat={forceFormat}
      doneTitle={doneTitle}
    />
  );
}

function GroupDrillInner({
  data,
  title,
  empty,
  pickHint,
  groups,
  mode,
  forceFormat,
  doneTitle,
}: {
  data: AgencyData;
  title: string;
  empty: string;
  pickHint: string;
  groups: DrillGroup[];
  mode: StudyMode;
  forceFormat: 'choice' | 'typed';
  doneTitle?: string;
}) {
  const { agency, cardList } = data;
  const [group, setGroup] = useState<DrillGroup | null>(null);
  const [queue, setQueue] = useState<string[] | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const introduced = introducedItemIds(cardList);
  const quizItems = group ? group.items.filter((i) => introduced.has(i.id)) : [];
  const label = (i: Item) => `${agency.kindLabels[i.kind].singular} ${i.number}`;

  const reset = () => {
    setGroup(null);
    setQueue(null);
    setSummary(null);
  };

  const start = (items: Item[]) => {
    setSummary(null);
    setQueue(interleave(items.flatMap((i) => DIRECTIONS.map((d) => cardId(i.id, d)))));
  };

  if (summary && group) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={title} />
        <SessionDone data={data} summary={summary} title={doneTitle ?? `${title} drilled`}>
          {quizItems.length >= 2 && <Button onClick={() => start(quizItems)}>Same set again</Button>}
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

  if (group && queue) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={title} back="/drills" />
        <QuizRunner key={queue.join()} data={data} initialQueue={queue} mode={mode} forceFormat={forceFormat} pool={quizItems} onFinish={setSummary} />
      </div>
    );
  }

  if (group) {
    const unstarted = group.items.filter((i) => !introduced.has(i.id));
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={title} back="/drills" />
        <Panel>
          <ul className="divide-y divide-line">
            {group.items.map((i) => (
              <li key={i.id} className="flex items-baseline gap-3 py-2.5">
                <span className="w-24 shrink-0 font-mono font-semibold text-ink">{label(i)}</span>
                <span className="min-w-0 flex-1 text-lg text-ink">{i.meaning}</span>
                {!introduced.has(i.id) && <span className="shrink-0 text-xs text-muted">not started</span>}
              </li>
            ))}
          </ul>
        </Panel>
        <p className="text-sm text-muted">Say out loud what makes each one different, then quiz yourself.</p>
        {unstarted.length > 0 && (
          <p className="text-xs text-muted">
            {unstarted.map(label).join(', ')} {unstarted.length === 1 ? 'has' : 'have'} not been through Learn yet, so{' '}
            {unstarted.length === 1 ? 'it stays' : 'they stay'} out of the quiz. That keeps this drill from skipping the first meeting.
          </p>
        )}
        {quizItems.length >= 2 ? (
          <Button onClick={() => start(quizItems)}>Quiz me</Button>
        ) : (
          <Panel>
            <p className="text-sm text-ink">Learn at least two of these first, then this set can be quizzed against each other.</p>
          </Panel>
        )}
        <Button variant="secondary" onClick={reset}>
          Pick another set
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={title} back="/drills" />
      {!groups.length ? (
        <Panel className="text-muted">{empty}</Panel>
      ) : (
        <>
          <p className="text-sm text-muted">{pickHint}</p>
          <ul className="divide-y divide-line rounded-md border border-line bg-surface">
            {groups.map((g) => (
              <li key={g.key}>
                <button
                  type="button"
                  onClick={() => setGroup(g)}
                  className={`w-full px-4 py-3 text-left hover:bg-sunken ${g.ready === false ? 'opacity-60' : ''}`}
                >
                  <span className="block font-mono text-[15px] font-semibold text-ink">{g.heading}</span>
                  <span className="mt-0.5 block truncate text-sm text-muted">{g.sub}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
