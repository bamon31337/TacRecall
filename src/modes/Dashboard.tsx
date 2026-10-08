import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { daysUntil, parseExamDate } from '../srs/scheduler';
import { categoryStats, overallRecall, reviewForecast, reviewsToday, studyStreak } from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import { updateSettings } from '../state/settings';
import { isIos, isStandalone } from '../state/storage';
import { formatDate, formatWhen, Loading, Panel, pct, ProgressBar, Section } from '../ui/components';
import { BookIcon, ChevronRightIcon, GearIcon, RepeatIcon } from '../ui/icons';

export function Dashboard() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  const { deck, agency, settings, cardList, cards, reviews } = data;

  const now = new Date();
  const exam = parseExamDate(settings.examDate);
  const examDays = exam ? daysUntil(exam, now) : null;
  const forecast = reviewForecast(cardList, now);
  const introduced = introducedItemIds(cardList).size;
  const total = deck.items.length;
  const learnedToday = itemsIntroducedToday(cardList, now);
  const chunk = nextChunk(deck, introducedItemIds(cardList));
  const recallNow = overallRecall(deck, cards, now);
  const recallAtExam = exam && exam > now ? overallRecall(deck, cards, exam) : null;
  const streak = studyStreak(reviews, now);
  const today = reviewsToday(reviews, now);
  const todayAccuracy = today.length ? today.filter((r) => r.outcome !== 'wrong').length / today.length : null;
  const cats = categoryStats(deck, cards, now, exam);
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

      {!exam && (
        <Link to="/settings" className="flex items-center justify-between rounded-md border border-dashed border-line px-4 py-3 text-sm text-muted">
          Set your exam date so reviews are timed for it.
          <ChevronRightIcon size={16} />
        </Link>
      )}

      <div className="flex flex-col gap-2">
        <StudyCard
          to="/review"
          icon={<RepeatIcon size={22} />}
          title="Review"
          what="Bring back what you've learned"
          primary={forecast.readyNow > 0}
          stat={cardList.length ? `${forecast.readyNow}` : undefined}
          statLabel="ready now"
          detail={
            !cardList.length
              ? 'Nothing yet. Items arrive here after you learn them.'
              : forecast.readyNow
                ? forecast.laterToday
                  ? `${forecast.laterToday} more come back later today.`
                  : undefined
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
          primary={forecast.readyNow === 0 && !!chunk}
          stat={`${learnedToday}/${settings.newItemsPerDay}`}
          statLabel="new today"
          detail={chunk ? `Next: ${deck.categoriesById.get(chunk.categoryId)!.name}, ${chunk.itemIds.length} items.` : "You've met every item."}
        />
      </div>

      <Section title="Progress">
        <div className="grid grid-cols-3 divide-x divide-line rounded-md border border-line bg-surface text-center">
          <Stat value={`${introduced}/${total}`} label="learned" />
          <Stat value={`${streak}`} label={`day streak`} />
          <Stat value={todayAccuracy !== null ? pct(todayAccuracy) : `${today.length}`} label={todayAccuracy !== null ? `right today (${today.length})` : 'answers today'} />
        </div>
        <div className="mt-4 flex flex-col gap-3">
          <Meter label="Predicted recall if tested now" value={recallNow} />
          {recallAtExam !== null && <Meter label={`On exam day (${formatDate(exam!)}) with no more study`} value={recallAtExam} />}
          <p className="text-xs text-muted">
            Estimated from your answer history. Items you haven't learned count as zero.
          </p>
        </div>
      </Section>

      <Section title="By category" right="learned · recall">
        <ul className="flex flex-col gap-3">
          {cats.map((c) => (
            <li key={c.category.id}>
              <div className="mb-1 flex justify-between gap-2 text-sm">
                <span className="truncate text-ink">{c.category.name}</span>
                <span className="shrink-0 font-mono text-xs text-muted">
                  {c.introduced}/{c.total} · {pct(c.recall)}
                </span>
              </div>
              <ProgressBar value={c.recall} />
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
      className={`flex items-center gap-3 rounded-md border p-4 transition active:translate-y-px ${
        primary ? 'border-ink bg-ink text-paper' : 'border-line bg-surface text-ink hover:border-muted'
      }`}
    >
      <span className={primary ? 'text-paper' : 'text-muted'}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg leading-tight font-bold">{title}</span>
        <span className={`block text-sm ${primary ? 'opacity-80' : 'text-muted'}`}>{what}</span>
        {detail && <span className={`mt-1 block text-xs ${primary ? 'opacity-70' : 'text-muted'}`}>{detail}</span>}
      </span>
      {stat !== undefined && (
        <span className="shrink-0 text-right">
          <span className="block font-mono text-2xl leading-none font-semibold">{stat}</span>
          <span className={`text-[11px] ${primary ? 'opacity-70' : 'text-muted'}`}>{statLabel}</span>
        </span>
      )}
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
