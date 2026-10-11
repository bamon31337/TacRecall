import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cardId, DIRECTIONS } from '../data/types';
import { describeTest, encodeSpec, sanitizeSpec, TEST_PRESETS } from '../srs/practice';
import { dueCards, interleave, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { LEARN_AHEAD_MS } from '../srs/scheduler';
import { reviewForecast, weakCards } from '../srs/stats';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { lastExam } from '../state/settings';
import { Button, formatWhen, LinkButton, Loading, PageHeader, Panel, pct, Section } from '../ui/components';
import { ChevronRightIcon } from '../ui/icons';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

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
  const exam = lastExam(settings, deck.agencyId);
  const examMisses = exam?.missedItemIds?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Review" />
        <p className="text-[15px] text-muted">
          Keeps what you&apos;ve already{' '}
          <Link to="/learn" className="font-semibold text-ink underline decoration-line underline-offset-2">
            started
          </Link>{' '}
          from fading. Each question comes back right before you&apos;d likely forget it. Short practice tests are here too. The final
          exam is the full typed test, with the score only at the end.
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
                  ` ${forecast.laterToday} more come back later today: items you learned or missed today return after a short gap. That's the schedule working, not you falling behind.`}
              </p>
              {forecast.readyNow > 0 ? (
                <LinkButton to="/review/session">Start review</LinkButton>
              ) : (
                <p className="text-sm text-ink">
                  All caught up.{forecast.nextAt && ` Next one ${formatWhen(forecast.nextAt, now)}.`}
                  {weak > 0 ? (
                    <>
                      {' '}
                      Want more? Practice{' '}
                      <Link to="/review/weak" className="font-semibold underline decoration-line underline-offset-2">
                        weak spots
                      </Link>{' '}
                      or take a test below.
                    </>
                  ) : (
                    ' Want more? Take a test below.'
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

      <Section title="Test yourself">
        <div className="flex flex-col gap-2">
          {TEST_PRESETS.map((p) => (
            <TestCard key={p.id} to={`/test?${encodeSpec(p.spec)}`} title={p.title} body={p.body} />
          ))}
          {settings.savedTests.map((t) => {
            const spec = sanitizeSpec(deck, t.spec);
            if (!spec) return null;
            return <TestCard key={t.id} to={`/test?${encodeSpec(spec)}`} title={t.name} body={describeTest(deck, data.agency, spec)} />;
          })}
          <TestCard to="/test/new" title="Custom test" body="Choose the scope, direction, question type, and length. Save a setup to start it again from here." />
          <TestCard
            to="/exam"
            title="Final exam"
            body={`All ${deck.items.length}, typed, in random order. Unlike the tests above, you don't see any answers until the score at the end.`}
            stat={exam && exam.total ? pct(exam.correct / exam.total) : undefined}
            statLabel="last score"
          />
          {examMisses > 0 && exam && (
            <TestCard
              to="/review/misses"
              title="Exam misses"
              body={`The ${examMisses} you got wrong on your last final exam (${formatWhen(new Date(exam.at), now)}), asked both ways.`}
            />
          )}
          <p className="mt-1 text-xs text-muted">
            Answers on items you've learned also count as reviews. Items you haven't learned yet are scored but not added to your schedule.
            Pictures and memory hooks follow <Link to="/settings" className="font-semibold text-ink underline decoration-line underline-offset-2">Settings</Link>.
          </p>
        </div>
      </Section>

      {history.length > 0 && (
        <Section title="Recent tests">
          <ul className="divide-y divide-line text-sm">
            {history.map((t) => (
              <li key={t.at} className="flex items-baseline gap-3 py-2">
                <span className="w-20 shrink-0 text-muted">{formatWhen(new Date(t.at), now)}</span>
                <span className={`min-w-0 flex-1 truncate ${t.kind === 'exam' ? 'font-semibold text-ink' : 'text-ink'}`}>{t.label}</span>
                <span className="font-mono text-ink">{t.total ? pct(t.correct / t.total) : '–'}</span>
                <span className="w-14 text-right font-mono text-xs text-muted">
                  {t.correct}/{t.total}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

    </div>
  );
}

function TestCard({
  to,
  title,
  body,
  stat,
  statLabel,
}: {
  to: string;
  title: string;
  body: string;
  stat?: string;
  statLabel?: string;
}) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-md border border-line bg-surface p-4 transition hover:border-muted active:translate-y-px">
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{body}</span>
      </span>
      {stat ? (
        <span className="shrink-0 text-right">
          <span className="block font-mono text-xl leading-none font-semibold text-ink">{stat}</span>
          <span className="text-[11px] text-muted">{statLabel}</span>
        </span>
      ) : (
        <ChevronRightIcon size={16} className="shrink-0 text-faint" />
      )}
    </Link>
  );
}

/** due: the regular review. weak: lowest predicted recall and most misses. misses: what the last final exam got wrong. */
export type SessionKind = 'due' | 'weak' | 'misses';

const SESSION_COPY: Record<SessionKind, { title: string; done: string; empty: string; back: string; backLabel: string }> = {
  due: { title: 'Review', done: 'Review done', empty: 'All caught up.', back: '/review', backLabel: 'Back to Review' },
  weak: { title: 'Weak spots', done: 'Weak spots drilled', empty: 'No weak spots right now.', back: '/review', backLabel: 'Back to Review' },
  misses: {
    title: 'Exam misses',
    done: 'Exam misses drilled',
    empty: 'Nothing to drill. Your last final exam had no misses, or you haven\u2019t taken one yet.',
    back: '/review',
    backLabel: 'Back to Review',
  },
};

export function ReviewSessionPage({ kind = 'due' }: { kind?: SessionKind }) {
  const data = useAgencyData();
  const [round, setRound] = useState(0);
  if (!data) return <Loading />;
  return <ReviewSession key={`${kind}-${round}`} data={data} kind={kind} onAgain={() => setRound((r) => r + 1)} />;
}

function sessionQueue(data: AgencyData, kind: SessionKind): string[] {
  const now = new Date();
  if (kind === 'weak') return interleave(weakCards(data.cardList, data.reviews, now).map((w) => w.card.id));
  if (kind === 'misses') {
    const ids = lastExam(data.settings, data.deck.agencyId)?.missedItemIds ?? [];
    return interleave(ids.filter((id) => data.deck.itemsById.has(id)).flatMap((id) => DIRECTIONS.map((d) => cardId(id, d))));
  }
  return interleave(dueCards(data.cardList, now, LEARN_AHEAD_MS).map((c) => c.id));
}

function ReviewSession({ data, kind, onAgain }: { data: AgencyData; kind: SessionKind; onAgain: () => void }) {
  const [queue] = useState(() => sessionQueue(data, kind));
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const copy = SESSION_COPY[kind];

  const canLearnMore =
    nextChunk(data.deck, introducedItemIds(data.cardList)) !== null &&
    itemsIntroducedToday(data.cardList, new Date()) < data.settings.newItemsPerDay;

  if (summary) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title={copy.title} />
        <SessionDone
          data={data}
          summary={summary}
          title={copy.done}
          note={summary.missedItemIds.length ? 'Missed items will come back sooner.' : undefined}
        >
          {kind === 'due' && canLearnMore && <LinkButton to="/learn/new">Learn a new set</LinkButton>}
          {kind !== 'due' && (
            <Button variant="secondary" onClick={onAgain}>
              {kind === 'weak' ? 'Drill weak spots again' : 'Go through them again'}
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
      <QuizRunner data={data} initialQueue={queue} mode={kind === 'due' ? 'review' : 'weak'} onFinish={setSummary} />
    </div>
  );
}
