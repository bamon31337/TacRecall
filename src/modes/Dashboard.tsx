import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { daysUntil, parseExamDate } from '../srs/scheduler';
import { categoryStats, masteryBreakdown, overallRecall, reviewForecast, reviewsToday, solidCount, studyStreak } from '../srs/stats';
import { useAgencyData, useClockTick } from '../state/hooks';
import { updateSettings } from '../state/settings';
import { isIos, isStandalone } from '../state/storage';
import {
  Button,
  formatDate,
  LinkButton,
  formatWhen,
  Loading,
  MasteryLegend,
  MasteryStrip,
  masterySummary,
  Panel,
  pct,
  ProgressBar,
  Section,
  SOLID_EXPLAINER,
} from '../ui/components';
import { BookIcon, ChevronRightIcon, GearIcon, RepeatIcon } from '../ui/icons';

export function Dashboard() {
  const data = useAgencyData();
  useClockTick();
  if (!data) return <Loading />;
  const { deck, agency, settings, cardList, cards, reviews } = data;

  const now = new Date();
  const exam = parseExamDate(settings.examDate);
  const examDays = exam ? daysUntil(exam, now) : null;
  const forecast = reviewForecast(cardList, now);
  const total = deck.items.length;
  const goal = settings.newItemsPerDay;
  const leftToday = Math.max(0, goal - itemsIntroducedToday(cardList, now));
  const chunk = nextChunk(deck, introducedItemIds(cardList));
  const recallNow = overallRecall(deck, cards, now);
  const recallAtExam = exam && exam > now ? overallRecall(deck, cards, exam) : null;
  const streak = studyStreak(reviews, now);
  const today = reviewsToday(reviews, now);
  const todayAccuracy = today.length ? today.filter((r) => r.outcome !== 'wrong').length / today.length : null;
  const cats = categoryStats(deck, cards, now, exam);
  const mastery = masteryBreakdown(deck.items, cards);
  const solid = solidCount(mastery);
  const showInstall = isIos() && !isStandalone() && !settings.installHintDismissed;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-ink">TacRecall</h1>
          <p className="text-sm text-muted">
            {agency.shortName} signals &amp; codes
            {exam && examDays !== null && examDays >= 0 && (
              <>
                {' · '}
                <span className="font-semibold text-accent">
                  exam {examDays === 0 ? 'today' : `in ${examDays} day${examDays === 1 ? '' : 's'}`}
                </span>
              </>
            )}
          </p>
        </div>
        <Link to="/settings" className="-mr-1.5 p-1.5 text-muted hover:text-ink" aria-label="Settings">
          <GearIcon size={22} />
        </Link>
      </header>

      {showInstall && (
        <Panel className="border-l-4 border-l-accent">
          <p className="font-semibold text-ink">Add TacRecall to your Home Screen</p>
          <p className="mt-1 text-sm text-muted">
            In Safari, tap Share, then <span className="font-semibold text-ink">Add to Home Screen</span>. It opens like an app, works
            offline, and keeps Safari from clearing your progress.
          </p>
          <button type="button" className="mt-2 text-sm font-semibold text-accent" onClick={() => void updateSettings({ installHintDismissed: true })}>
            Dismiss
          </button>
        </Panel>
      )}

      {exam && examDays !== null && examDays < 0 && (
        <Panel className="border-l-4 border-l-accent">
          <p className="font-semibold text-ink">Your exam date ({formatDate(exam)}) has passed.</p>
          <p className="mt-1 text-sm text-muted">
            Set a new date if there&apos;s another test, or clear it and keep reviewing at the normal pace.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <LinkButton to="/settings" variant="secondary">
              Set a new date
            </LinkButton>
            <Button variant="secondary" onClick={() => void updateSettings({ examDate: null })}>
              Clear it
            </Button>
          </div>
        </Panel>
      )}

      {!exam && (
        <Link to="/settings" className="flex items-center justify-between rounded-md border border-dashed border-line px-4 py-3 text-sm text-muted">
          Set your exam date so reviews are timed for it.
          <ChevronRightIcon size={16} />
        </Link>
      )}

      <Section title="Today">
        <p className="mb-2 text-sm text-muted">
          {forecast.readyNow > 0
            ? `Do reviews first — those are the ones about to fade. Then meet new items, up to today's goal of ${goal}.`
            : !cardList.length
              ? `Start with Learn. Today's goal is ${goal} new items. Reviews begin after the first set.`
              : forecast.laterToday
                ? `Nothing is due this minute. ${forecast.laterToday} ${forecast.laterToday === 1 ? 'comes' : 'come'} back later today. New items are up to today's goal of ${goal}.`
                : `You're caught up on reviews. New items, up to today's goal of ${goal}, are next.`}
        </p>
        <div className="flex flex-col gap-2">
          <StudyCard
            to="/review"
            icon={<RepeatIcon size={22} />}
            title="Review"
            what="Bring back what you've already started"
            primary={forecast.readyNow > 0}
            stat={forecast.readyNow > 0 ? `${forecast.readyNow}` : undefined}
            statLabel="waiting now"
            detail={
              !cardList.length
                ? 'Nothing yet. Items arrive here after you learn them.'
                : forecast.readyNow
                  ? forecast.laterToday
                    ? `${forecast.laterToday} more come back later today — that's the schedule, not you falling behind.`
                    : 'Each number is one direction (number→meaning or meaning→number), so one item is two questions.'
                  : forecast.laterToday && forecast.nextAt
                    ? `${forecast.laterToday} ${forecast.laterToday === 1 ? 'comes' : 'come'} back later today. Next one ${formatWhen(forecast.nextAt, now)}.`
                    : forecast.nextAt
                      ? `All caught up. Next one ${formatWhen(forecast.nextAt, now)}.`
                      : 'All caught up.'
            }
          />
          <StudyCard
            to="/learn"
            icon={<BookIcon size={22} />}
            title="Learn"
            what="Meet new items for the first time"
            primary={forecast.readyNow === 0 && !!chunk && leftToday > 0}
            stat={chunk && leftToday > 0 ? `${leftToday}` : undefined}
            statLabel={chunk && leftToday > 0 ? `new left of ${goal}` : 'new left today'}
            detail={
              !chunk
                ? `You've met all ${total} items.`
                : leftToday
                  ? `Next up is a short set we pick for you: ${deck.categoriesById.get(chunk.categoryId)!.name}, ${chunk.itemIds.length} items.`
                  : `Today's goal of ${goal} is done. More is optional; extra time is better on Review.`
            }
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          The big numbers are today&apos;s queue, not a score.
        </p>
      </Section>

      <Section title="Mastery">
        <div className="rounded-md border border-line bg-surface p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p
              className={`font-mono text-2xl font-semibold ${
                solid === 0 ? 'text-faint' : solid / total >= 0.85 ? 'text-good' : solid / total >= 0.4 ? 'text-warn' : 'text-bad'
              }`}
            >
              {solid}
              <span className="text-base font-normal text-muted">/{total}</span>
            </p>
            <p className="text-right text-sm text-muted">{masterySummary(mastery, total)}</p>
          </div>
          <MasteryStrip counts={mastery} total={total} className="mt-3" />
          <MasteryLegend className="mt-3" />
          <p className="mt-3 text-xs text-muted">{SOLID_EXPLAINER}</p>
        </div>

        <div className="mt-3 grid grid-cols-3 divide-x divide-line rounded-md border border-line bg-surface text-center">
          <Stat value={`${mastery.learning}`} label="still learning" />
          <Stat value={`${streak}`} label="day streak" />
          <Stat
            value={todayAccuracy !== null ? pct(todayAccuracy) : `${today.length}`}
            label={todayAccuracy !== null ? `right today (${today.length})` : 'answers today'}
          />
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <Meter label="If you took the test right now" value={recallNow} />
          {recallAtExam !== null && <Meter label={`On exam day (${formatDate(exam!)}) with no more study`} value={recallAtExam} />}
          <p className="text-xs text-muted">Estimated from your answer history. Items you haven&apos;t started count as zero.</p>
        </div>
      </Section>

      <Section title="By category" right="remembered both ways">
        <ul className="flex flex-col gap-3">
          {cats.map((c) => (
            <li key={c.category.id}>
              <div className="mb-1 flex justify-between gap-2 text-sm">
                <span className="truncate text-ink">{c.category.name}</span>
                <span className="shrink-0 font-mono text-xs text-muted">
                  {c.solid}/{c.total}
                </span>
              </div>
              <MasteryStrip counts={c.mastery} total={c.total} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function StudyCard({
  to,
  icon,
  title,
  what,
  stat,
  statLabel,
  detail,
  primary,
}: {
  to: string;
  icon: ReactNode;
  title: string;
  what: string;
  stat?: string;
  statLabel: string;
  detail?: string;
  primary: boolean;
}) {
  return (
    <Link
      to={to}
      className={`relative flex items-start gap-3 rounded-md border bg-surface p-4 text-ink transition active:translate-y-px ${
        primary ? 'border-accent before:absolute before:inset-y-0 before:left-0 before:w-1 before:rounded-l-md before:bg-accent' : 'border-line hover:border-muted'
      }`}
    >
      <span className={`mt-0.5 ${primary ? 'text-accent' : 'text-muted'}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="text-lg leading-tight font-bold">{title}</span>
            {primary && <span className="text-[10px] font-semibold tracking-[0.12em] text-accent uppercase">Up next</span>}
          </span>
          {stat !== undefined && (
            <span className="shrink-0 text-right">
              <span className="block font-mono text-2xl leading-none font-semibold">{stat}</span>
              <span className="mt-1 block text-[11px] leading-tight text-muted">{statLabel}</span>
            </span>
          )}
        </span>
        <span className="mt-1 block text-sm text-muted">{what}</span>
        {detail && <span className="mt-1 block text-xs text-muted">{detail}</span>}
      </span>
    </Link>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="px-2 py-3">
      <p className="font-mono text-xl font-semibold text-ink">{value}</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between gap-2 text-sm">
        <span className="text-ink">{label}</span>
        <span className="font-mono font-semibold text-ink">{pct(value)}</span>
      </div>
      <ProgressBar value={value} />
    </div>
  );
}
