import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { encodeSpec, FULL_TEST } from '../srs/practice';
import { dueCards, interleave, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { LEARN_AHEAD_MS } from '../srs/scheduler';
import { reviewForecast, weakCards } from '../srs/stats';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { Button, formatWhen, LinkButton, Loading, PageHeader, Panel, pct, Section } from '../ui/components';
import { DisplayOptions } from '../ui/ItemExtras';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';
import { TestBuilder } from './TestPage';

export function ReviewPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <ReviewHub data={data} />;
}

function ReviewHub({ data }: { data: AgencyData }) {
  const { deck, settings, cardList, reviews } = data;
  const now = new Date();
  const forecast = reviewForecast(cardList, now);
  const weak = weakCards(cardList, reviews, now).length;
  const history = settings.testHistory.filter((t) => t.agencyId === deck.agencyId).slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Review" />
        <p className="text-[15px] text-muted">
          Brings back items you've already{' '}
          <Link to="/learn" className="font-semibold text-ink underline decoration-line underline-offset-2">
            learned
          </Link>
          , each one right before you'd likely forget it. Miss one and it returns sooner; know it well and it waits longer.
        </p>
      </div>

      <Section title="Today's review">
        <Panel className="flex flex-col gap-3">
          {!cardList.length ? (
            <p className="text-ink">Nothing to review yet. Learn a set first and it will show up here.</p>
          ) : (
            <>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-5xl font-semibold text-ink">{forecast.readyNow}</span>
                <span className="text-muted">ready now</span>
              </div>
              {forecast.laterToday > 0 && (
                <p className="text-sm text-muted">
                  <span className="font-semibold text-ink">{forecast.laterToday} more</span> later today. Items you learned or missed today
                  come back after short gaps, so this count can grow through the day. That's the schedule working, not you falling behind.
                </p>
              )}
              {forecast.readyNow > 0 ? (
                <LinkButton to="/review/session">Start review</LinkButton>
              ) : (
                <p className="text-sm text-ink">All caught up.{forecast.nextAt && ` Next one ${formatWhen(forecast.nextAt, now)}.`}</p>
              )}
            </>
          )}
        </Panel>
      </Section>

      {weak > 0 && (
        <Section title="Weak spots" right={`${weak}`}>
          <LinkButton to="/review/session?weak=1" variant="secondary">
            Drill your {weak} weakest card{weak === 1 ? '' : 's'}
          </LinkButton>
        </Section>
      )}

      <Section title="Practice test">
        <div className="flex flex-col gap-3">
          <LinkButton to={`/test?${encodeSpec(FULL_TEST)}`} variant="secondary">
            Full test, all {deck.items.length} items
          </LinkButton>
          <TestBuilder data={data} />
        </div>
      </Section>

      {history.length > 0 && (
        <Section title="Recent tests">
          <ul className="divide-y divide-line text-sm">
            {history.map((t) => (
              <li key={t.at} className="flex items-baseline gap-3 py-2">
                <span className="w-20 shrink-0 text-muted">{formatWhen(new Date(t.at), now)}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{t.label}</span>
                <span className="font-mono text-ink">{t.total ? pct(t.correct / t.total) : '–'}</span>
                <span className="w-14 text-right font-mono text-xs text-muted">
                  {t.correct}/{t.total}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="While reviewing">
        <Panel>
          <DisplayOptions settings={settings} />
        </Panel>
      </Section>
    </div>
  );
}

export function ReviewSessionPage() {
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
        <SessionDone
          data={data}
          summary={summary}
          title={weak ? 'Weak spots drilled' : 'Review done'}
          note={summary.missedItemIds.length ? 'Missed items will come back sooner.' : undefined}
        >
          {canLearnMore && <LinkButton to="/learn/new">Learn a new set</LinkButton>}
          {weak && (
            <Button variant="secondary" onClick={onAgain}>
              Drill weak spots again
            </Button>
          )}
          <LinkButton to="/review" variant="secondary">
            Back to Review
          </LinkButton>
        </SessionDone>
      </div>
    );
  }

  if (!queue.length) {
    const forecast = reviewForecast(data.cardList, new Date());
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={title} back="/review" />
        <Panel>
          <p className="font-semibold text-ink">{weak ? 'No weak spots right now.' : 'All caught up.'}</p>
          {!weak && forecast.nextAt && <p className="mt-1 text-muted">Next one {formatWhen(forecast.nextAt)}.</p>}
          {!data.cardList.length && <p className="mt-1 text-muted">Learn some items first and they'll show up here.</p>}
        </Panel>
        {canLearnMore && <LinkButton to="/learn/new">Learn a new set</LinkButton>}
        <LinkButton to="/review" variant="secondary">
          Back to Review
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={title} back="/review" />
      <QuizRunner data={data} initialQueue={queue} mode={weak ? 'weak' : 'review'} onFinish={setSummary} />
    </div>
  );
}
