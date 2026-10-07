import { Link } from 'react-router-dom';
import { dueCards, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { daysUntil, LEARN_AHEAD_MS, parseExamDate } from '../srs/scheduler';
import {
  categoryStats,
  overallRecall,
  projectedFinish,
  reviewsToday,
  studyStreak,
  suggestedNewPerDay,
  weakCards,
} from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import { updateSettings } from '../state/settings';
import { isIos, isStandalone } from '../state/storage';
import { formatDate, LinkButton, Loading, Panel, pct, ProgressBar } from '../ui/components';

export function Dashboard() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  const { deck, agency, settings, cardList, cards, reviews } = data;

  const now = new Date();
  const exam = parseExamDate(settings.examDate);
  const examDays = exam ? daysUntil(exam, now) : null;
  const due = dueCards(cardList, now, LEARN_AHEAD_MS).length;
  const introduced = introducedItemIds(cardList).size;
  const total = deck.items.length;
  const remaining = total - introduced;
  const learnedToday = itemsIntroducedToday(cardList, now);
  const chunk = nextChunk(deck, introducedItemIds(cardList));
  const suggested = suggestedNewPerDay(remaining, exam && exam > now ? exam : null, now, settings.newItemsPerDay);
  const finish = remaining
    ? projectedFinish(remaining, settings.newItemsPerDay, now, Math.max(0, settings.newItemsPerDay - learnedToday))
    : null;
  const recallNow = overallRecall(deck, cards, now);
  const recallAtExam = exam && exam > now ? overallRecall(deck, cards, exam) : null;
  const streak = studyStreak(reviews, now);
  const today = reviewsToday(reviews, now);
  const todayAccuracy = today.length ? today.filter((r) => r.outcome !== 'wrong').length / today.length : null;
  const weak = weakCards(cardList, reviews, now).length;
  const cats = categoryStats(deck, cards, now, exam);
  const showInstall = isIos() && !isStandalone() && !settings.installHintDismissed;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">TacRecall</h1>
          <p className="text-sm text-slate-400">{agency.fullName}</p>
        </div>
        <Link to="/settings" className="rounded-lg p-2 text-2xl text-slate-400 hover:text-white" aria-label="Settings">
          ⚙️
        </Link>
      </header>

      {showInstall && (
        <Panel className="border-amber-800 bg-amber-950/30">
          <p className="font-semibold text-amber-200">Add TacRecall to your Home Screen</p>
          <p className="mt-1 text-sm text-slate-300">
            In Safari, tap the Share button, then <span className="font-semibold">Add to Home Screen</span>. It opens like an app, works
            offline, and keeps Safari from clearing your progress.
          </p>
          <button
            type="button"
            className="mt-2 text-sm text-slate-400 underline"
            onClick={() => void updateSettings({ installHintDismissed: true })}
          >
            Dismiss
          </button>
        </Panel>
      )}

      <Panel>
        {exam && examDays !== null && examDays >= 0 ? (
          <div className="flex items-baseline justify-between">
            <span className="text-slate-300">Exam {formatDate(exam)}</span>
            <span className="text-2xl font-bold text-amber-300">
              {examDays === 0 ? 'Today' : `${examDays} day${examDays === 1 ? '' : 's'}`}
            </span>
          </div>
        ) : (
          <Link to="/settings" className="flex items-center justify-between text-slate-300">
            <span>{exam ? 'Exam date has passed.' : 'Set your exam date so reviews are timed for it.'}</span>
            <span className="text-amber-300">Set ›</span>
          </Link>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-2">
        <LinkButton to="/review" variant={due ? 'primary' : 'secondary'}>
          {due ? `Review ${due} due card${due === 1 ? '' : 's'}` : 'No reviews due'}
        </LinkButton>
        {chunk && (
          <LinkButton to="/learn" variant={due ? 'secondary' : 'primary'}>
            Learn new: {deck.categoriesById.get(chunk.categoryId)!.icon} {deck.categoriesById.get(chunk.categoryId)!.name} ({chunk.itemIds.length})
          </LinkButton>
        )}
        {weak > 0 && (
          <LinkButton to="/review?weak=1" variant="secondary">
            Drill {weak} weak spot{weak === 1 ? '' : 's'}
          </LinkButton>
        )}
      </div>

      <Panel>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Streak" value={`${streak}d`} />
          <Stat label="Today" value={`${today.length}`} sub={todayAccuracy !== null ? `${pct(todayAccuracy)} right` : 'answers'} />
          <Stat label="Learned" value={`${introduced}/${total}`} />
        </div>
      </Panel>

      <Panel className="flex flex-col gap-3">
        <div>
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-slate-300">Predicted recall if tested now</span>
            <span className="font-semibold text-white">{pct(recallNow)}</span>
          </div>
          <ProgressBar value={recallNow} />
        </div>
        {recallAtExam !== null && (
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-slate-300">On exam day with no more study</span>
              <span className="font-semibold text-white">{pct(recallAtExam)}</span>
            </div>
            <ProgressBar value={recallAtExam} />
          </div>
        )}
        <p className="text-sm text-slate-400">
          {remaining === 0
            ? 'Every item is learned. Daily reviews keep it fresh.'
            : `New today: ${learnedToday}/${settings.newItemsPerDay}. At this pace you'll have learned everything by ${formatDate(finish!)}.`}
        </p>
        {exam && exam > now && remaining > 0 && suggested > settings.newItemsPerDay && (
          <p className="rounded-lg bg-amber-950/40 p-2 text-sm text-amber-200">
            To finish learning a few days before the exam, aim for {suggested} new items a day.{' '}
            <button type="button" className="underline" onClick={() => void updateSettings({ newItemsPerDay: suggested })}>
              Use {suggested}/day
            </button>
          </p>
        )}
      </Panel>

      <Panel>
        <h2 className="mb-3 font-semibold text-white">By category</h2>
        <ul className="flex flex-col gap-3">
          {cats.map((c) => (
            <li key={c.category.id}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-slate-300">
                  {c.category.icon} {c.category.name}
                </span>
                <span className="text-slate-400">
                  {c.introduced}/{c.total} · {pct(c.recall)}
                </span>
              </div>
              <ProgressBar value={c.recall} />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-xl font-bold text-white">{value}</p>
      <p className="text-xs text-slate-400">{sub ?? label}</p>
      {sub && <p className="text-xs text-slate-500">{label}</p>}
    </div>
  );
}
