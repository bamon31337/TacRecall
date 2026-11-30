import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cardId, DIRECTIONS } from '../data/types';
import { dueCards, interleave, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { LEARN_AHEAD_MS } from '../srs/scheduler';
import { reviewForecast, weakCards } from '../srs/stats';
import { useAgencyData, useClockTick, type AgencyData } from '../state/hooks';
import { lastExam } from '../state/settings';
import { Button, formatWhen, LinkButton, Loading, PageHeader, Panel, Section } from '../ui/components';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

/** Questions in one review sitting when a lot is due, for example after a few days off. */
const REVIEW_BATCH = 20;

export function ReviewPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <ReviewHub data={data} />;
}

function ReviewHub({ data }: { data: AgencyData }) {
  useClockTick();
  const { deck, cardList, reviews } = data;
  const now = new Date();
  const forecast = reviewForecast(cardList, now);
  const weak = weakCards(cardList, reviews, now).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Review" />
        <p className="text-[15px] text-muted">
          The schedule for what you&apos;ve already{' '}
          <Link to="/learn" className="font-semibold text-ink underline decoration-line underline-offset-2">
            started
          </Link>
          . Each question comes back right before you&apos;d likely forget it, and you see the answer right away. A score is on{' '}
          <Link to="/test" className="font-semibold text-ink underline decoration-line underline-offset-2">
            Test
          </Link>
          .
        </p>
      </div>

      <Section title="Due for review">
        <Panel className="flex flex-col gap-3">
          {!cardList.length ? (
            <p className="text-ink">Nothing to review yet. Learn a set first and it will show up here.</p>
          ) : (
            <>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-5xl font-semibold text-ink">{forecast.readyNow}</span>
                <span className="text-muted">question{forecast.readyNow === 1 ? '' : 's'} ready now</span>
              </div>
              <p className="text-sm text-muted">
                Every item is two questions, one each way (number to meaning, meaning to number), so this counts questions, not items.
                {forecast.laterToday > 0 &&
                  ` ${forecast.laterToday}${forecast.readyNow > 0 ? ' more' : ''} ${forecast.laterToday === 1 ? 'comes' : 'come'} back later today: items you learned or missed today return after a short gap. That's the schedule working, not you falling behind.`}
              </p>
              {forecast.readyNow > REVIEW_BATCH ? (
                <div className="flex flex-col gap-2">
                  <LinkButton to={`/review/session?limit=${REVIEW_BATCH}`}>Do {REVIEW_BATCH} now</LinkButton>
                  <LinkButton to="/review/session" variant="secondary">
                    All {forecast.readyNow}
                  </LinkButton>
                  <p className="text-xs text-muted">The {REVIEW_BATCH} most overdue go first. Short sittings through the day work as well as one long one.</p>
                </div>
              ) : forecast.readyNow > 0 ? (
                <LinkButton to="/review/session">Start review</LinkButton>
              ) : (
                <p className="text-sm text-ink">
                  {forecast.laterToday > 0 ? 'Nothing is due this minute.' : 'All caught up.'}
                  {forecast.nextAt && ` Next one ${formatWhen(forecast.nextAt, now)}.`}
                  {weak > 0 ? (
                    <>
                      {' '}
                      Want more? Practice{' '}
                      <Link to="/review/weak" className="font-semibold underline decoration-line underline-offset-2">
                        weak spots
                      </Link>
                      , or flip through the flashcards below.
                    </>
                  ) : (
                    ' Want more? Flip through the flashcards below.'
                  )}
                </p>
              )}
              {forecast.readyNow > 0 && weak > 0 && (
                <p className="text-sm text-muted">
                  Want extra reps on what you miss most?{' '}
                  <Link to="/review/weak" className="font-semibold text-ink underline decoration-line underline-offset-2">
                    Practice {weak} weak spot{weak === 1 ? '' : 's'}
                  </Link>
                  .
                </p>
              )}
            </>
          )}
        </Panel>
      </Section>

      <Section title="Flashcards">
        <Panel className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            All {deck.items.length}, shuffled. Flip to check yourself, then swipe or tap to the next one. Nothing here changes your
            schedule. The deck includes items you haven&apos;t learned, so a flip can show an answer{' '}
            <Link to="/learn" className="font-semibold text-ink underline decoration-line underline-offset-2">
              Learn
            </Link>{' '}
            hasn&apos;t introduced yet. Pictures and memory hooks follow{' '}
            <Link to="/settings" className="font-semibold text-ink underline decoration-line underline-offset-2">
              Settings
            </Link>
            .
          </p>
          <LinkButton to="/review/cards" variant="secondary">
            Open flashcards
          </LinkButton>
        </Panel>
      </Section>
    </div>
  );
}

/** due: the regular review. weak: lowest predicted recall and most misses. misses: what the last final exam got wrong. */
export type SessionKind = 'due' | 'weak' | 'misses';

const SESSION_COPY: Record<SessionKind, { title: string; done: string; empty: string; back: string; backLabel: string }> = {
  due: { title: 'Review', done: 'Review done', empty: 'All caught up.', back: '/review', backLabel: 'Back to Review' },
  weak: { title: 'Weak spots', done: 'Weak spots practiced', empty: 'No weak spots right now.', back: '/review', backLabel: 'Back to Review' },
  misses: {
    title: 'Exam misses',
    done: 'Exam misses practiced',
    empty: 'Nothing to practice. Your last final exam had no misses, or you haven\u2019t taken one yet.',
    back: '/test',
    backLabel: 'Back to Test',
  },
};

export function ReviewSessionPage({ kind = 'due' }: { kind?: SessionKind }) {
  const data = useAgencyData();
  const [params] = useSearchParams();
  const [round, setRound] = useState(0);
  const n = Number(params.get('limit'));
  const limit = kind === 'due' && Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
  if (!data) return <Loading />;
  return <ReviewSession key={`${kind}-${limit}-${round}`} data={data} kind={kind} limit={limit} onAgain={() => setRound((r) => r + 1)} />;
}

function sessionQueue(data: AgencyData, kind: SessionKind, limit?: number): string[] {
  const now = new Date();
  if (kind === 'weak') return interleave(weakCards(data.cardList, data.reviews, now).map((w) => w.card.id));
  if (kind === 'misses') {
    const ids = lastExam(data.settings, data.deck.agencyId)?.missedItemIds ?? [];
    return interleave(ids.filter((id) => data.deck.itemsById.has(id)).flatMap((id) => DIRECTIONS.map((d) => cardId(id, d))));
  }
  // Most overdue first, so a short batch takes the cards closest to being forgotten.
  const due = dueCards(data.cardList, now, LEARN_AHEAD_MS);
  return interleave((limit ? due.slice(0, limit) : due).map((c) => c.id));
}

function ReviewSession({ data, kind, limit, onAgain }: { data: AgencyData; kind: SessionKind; limit?: number; onAgain: () => void }) {
  const [queue] = useState(() => sessionQueue(data, kind, limit));
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const copy = SESSION_COPY[kind];

  const canLearnMore =
    nextChunk(data.deck, introducedItemIds(data.cardList)) !== null &&
    itemsIntroducedToday(data.cardList, new Date()) < data.settings.newItemsPerDay;

  if (summary) {
    const stillReady = dueCards(data.cardList, new Date(), LEARN_AHEAD_MS).length;
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={copy.title} />
        <SessionDone
          data={data}
          summary={summary}
          title={copy.done}
          note={summary.missedItemIds.length ? 'Missed items will come back sooner.' : undefined}
        >
          {kind === 'due' && stillReady > 0 && (
            <Button onClick={onAgain}>
              {limit ? `Do ${Math.min(limit, stillReady)} more` : `Review ${stillReady} more`} ({stillReady} ready)
            </Button>
          )}
          {kind === 'due' && canLearnMore && (
            <LinkButton to="/learn/new" variant={stillReady > 0 ? 'secondary' : 'primary'}>
              Learn a new set
            </LinkButton>
          )}
          {kind !== 'due' && (
            <Button variant="secondary" onClick={onAgain}>
              {kind === 'weak' ? 'Practice weak spots again' : 'Go through them again'}
            </Button>
          )}
          {kind === 'misses' && (
            <LinkButton to="/exam" variant="secondary">
              Retake the final exam
            </LinkButton>
          )}
          <LinkButton to={copy.back} variant="ghost">
            {copy.backLabel}
          </LinkButton>
        </SessionDone>
      </div>
    );
  }

  if (!queue.length) {
    const forecast = reviewForecast(data.cardList, new Date());
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={copy.title} back={copy.back} />
        <Panel>
          <p className="font-semibold text-ink">{copy.empty}</p>
          {kind === 'due' && forecast.nextAt && <p className="mt-1 text-muted">Next one {formatWhen(forecast.nextAt)}.</p>}
          {kind !== 'misses' && !data.cardList.length && <p className="mt-1 text-muted">Learn some items first and they'll show up here.</p>}
        </Panel>
        {kind === 'due' && canLearnMore && <LinkButton to="/learn/new">Learn a new set</LinkButton>}
        {kind === 'misses' && <LinkButton to="/exam">Take the final exam</LinkButton>}
        <LinkButton to={copy.back} variant="secondary">
          {copy.backLabel}
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={copy.title} back={copy.back} />
      <QuizRunner
        data={data}
        initialQueue={queue}
        mode={kind === 'due' ? 'review' : 'weak'}
        recordUnlearned={kind !== 'misses'}
        onFinish={setSummary}
      />
    </div>
  );
}
