import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { dueCards, interleave, itemsIntroducedToday, nextChunk, introducedItemIds } from '../srs/queue';
import { LEARN_AHEAD_MS } from '../srs/scheduler';
import { weakCards } from '../srs/stats';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { Button, LinkButton, Loading, PageHeader, Panel, formatDate } from '../ui/components';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

export function ReviewPage() {
  const data = useAgencyData();
  const [params] = useSearchParams();
  const weak = params.get('weak') === '1';
  const [round, setRound] = useState(0);
  if (!data) return <Loading />;
  return <ReviewSession key={`${weak}-${round}`} data={data} weak={weak} onAgain={() => setRound((r) => r + 1)} />;
}

function ReviewSession({ data, weak, onAgain }: { data: AgencyData; weak: boolean; onAgain: () => void }) {
  const [queue] = useState(() => {
    const now = new Date();
    const ids = weak
      ? weakCards(data.cardList, data.reviews, now).map((w) => w.card.id)
      : dueCards(data.cardList, now, LEARN_AHEAD_MS).map((c) => c.id);
    return interleave(ids);
  });
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const title = weak ? 'Weak spots' : 'Review';

  const canLearnMore =
    nextChunk(data.deck, introducedItemIds(data.cardList)) !== null &&
    itemsIntroducedToday(data.cardList, new Date()) < data.settings.newItemsPerDay;

  if (summary) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={title} />
        <SessionDone data={data} summary={summary} title={weak ? 'Weak spots drilled' : 'Reviews done'}>
          {canLearnMore && <LinkButton to="/learn">Learn new items</LinkButton>}
          {weak && (
            <Button variant="secondary" onClick={onAgain}>
              Drill weak spots again
            </Button>
          )}
          <LinkButton to="/" variant="secondary">
            Back to home
          </LinkButton>
        </SessionDone>
      </div>
    );
  }

  if (!queue.length) {
    const upcoming = [...data.cardList].sort((a, b) => a.fsrs.due.getTime() - b.fsrs.due.getTime())[0];
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={title} back="/" />
        <Panel className="text-center">
          <p className="text-4xl" aria-hidden>
            ✅
          </p>
          <p className="mt-2 font-semibold text-white">{weak ? 'No weak spots right now.' : 'All caught up.'}</p>
          {!weak && upcoming && <p className="mt-1 text-slate-400">Next review due {formatDate(upcoming.fsrs.due)}.</p>}
          {!data.cardList.length && <p className="mt-1 text-slate-400">Learn some items first and they'll show up here.</p>}
        </Panel>
        {canLearnMore && <LinkButton to="/learn">Learn new items</LinkButton>}
        <LinkButton to="/drills" variant="secondary">
          Try a drill
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={title} back="/" />
      <QuizRunner data={data} initialQueue={queue} mode={weak ? 'weak' : 'review'} onFinish={setSummary} />
    </div>
  );
}
