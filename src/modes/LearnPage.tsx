import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { itemSpeech, prepareRadio, unlockSpeech } from '../audio/speech';
import { unlockAudio } from '../audio/radio';
import type { AgencyConfig, Chunk, Item, Lesson } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { interleave, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { reviewForecast } from '../srs/stats';
import { useAgencyData, useClockTick, type AgencyData } from '../state/hooks';
import { introduceItems } from '../state/progress';
import { updateSettings } from '../state/settings';
import {
  Button,
  CategoryTag,
  ItemImage,
  ItemNumber,
  LinkButton,
  Loading,
  PageHeader,
  Panel,
  ProgressBar,
  Section,
} from '../ui/components';
import { HearButton } from '../ui/HearButton';
import { ChevronRightIcon } from '../ui/icons';
import { ConfusableHints, FamilyList, lookupPath, MnemonicEditor, RulesList } from '../ui/ItemExtras';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

export function LearnPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <LearnHub data={data} />;
}

function LearnHub({ data }: { data: AgencyData }) {
  useClockTick();
  const { deck, settings, cardList } = data;
  const now = new Date();
  const introduced = introducedItemIds(cardList);
  const chunk = nextChunk(deck, introduced);
  const learnedToday = itemsIntroducedToday(cardList, now);
  const goal = settings.newItemsPerDay;
  const leftToday = Math.max(0, goal - learnedToday);
  const setNumber = chunk ? deck.chunks.findIndex((c) => c.id === chunk.id) + 1 : deck.chunks.length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Learn" />

      {chunk && (
        <Section title="Today" right={`${Math.min(learnedToday, goal)} of ${goal}`}>
          <ProgressBar value={learnedToday / goal} neutral />
        </Section>
      )}

      <Section title="Your next set" right={chunk ? `set ${setNumber} of ${deck.chunks.length}` : undefined}>
        {chunk ? (
          <Panel className="flex flex-col gap-3">
            <div>
              <p className="font-semibold text-ink">{deck.categoriesById.get(chunk.categoryId)!.name}</p>
              <p className="mt-0.5 font-mono text-sm text-muted">{chunk.itemIds.map((id) => deck.itemsById.get(id)!.number).join(' · ')}</p>
            </div>
            {leftToday > 0 ? (
              <LinkButton to="/learn/new">{`Start, ${chunk.itemIds.length} item${chunk.itemIds.length === 1 ? '' : 's'}`}</LinkButton>
            ) : (
              <>
                <p className="text-sm text-ink">
                  Today&apos;s goal of {goal} new items is done. Spreading new items across days helps them stick, so extra time is best
                  spent on Review.
                </p>
                <LinkButton to="/learn/new?anyway=1" variant="secondary">
                  {`Learn ${chunk.itemIds.length} more anyway`}
                </LinkButton>
              </>
            )}
            <p className="text-sm text-muted">
              You see each item, write a memory hook, then answer a short quiz both ways. Sets are up to 5 items. The next one is here when
              you finish.
            </p>
          </Panel>
        ) : (
          <Panel>
            <p className="font-semibold text-ink">You've met all {deck.items.length} items.</p>
            <p className="mt-1 text-sm text-muted">
              <Link to="/review" className="font-semibold text-ink underline decoration-line underline-offset-2">
                Review
              </Link>{' '}
              keeps them fresh.
            </p>
          </Panel>
        )}
      </Section>

      <Families deck={deck} agency={data.agency} />

      <Section title="Rules to remember">
        <RulesList lessons={deck.lessons} />
      </Section>
    </div>
  );
}

/** A column count that fills every row. Falls back when the count has no tidy divisor. */
function fullRows(count: number): number {
  for (const columns of [6, 5, 4, 3]) if (count % columns === 0) return columns;
  return 4;
}

function Families({ deck, agency }: { deck: AgencyData['deck']; agency: AgencyConfig }) {
  const families = [...deck.families.values()]
    .filter((f) => f.itemIds.length >= 2)
    .sort((a, b) => a.base - b.base || a.kind.localeCompare(b.kind))
    .map((f) => ({
      id: f.id,
      chip: String(f.base),
      heading: `${agency.kindLabels[f.kind].singular} ${f.base}`,
      items: f.itemIds.map((id) => deck.itemsById.get(id)!),
    }));
  const [picked, setPicked] = useState<string | null>(null);
  const active = families.find((f) => f.id === picked) ?? families[0];
  if (!active) return null;
  const columns = fullRows(families.length);

  return (
    <Section title="Families">
      <div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {families.map((f) => {
          const on = f.id === active.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={on}
              onClick={() => setPicked(f.id)}
              className={`min-h-9 rounded-md border font-mono text-sm ${
                on ? 'border-ink bg-surface font-semibold text-ink' : 'border-transparent bg-sunken text-muted'
              }`}
            >
              {f.chip}
            </button>
          );
        })}
      </div>
      <div className="overflow-hidden rounded-md border border-line bg-surface">
        <p className="label px-4 pt-3 pb-1">{active.heading}</p>
        <ul>
          {active.items.map((item) => (
            <li key={item.id} className="border-t border-line">
              <Link to={lookupPath(item)} className="flex items-baseline gap-3 px-4 py-2.5 text-sm">
                <span className="w-12 shrink-0 font-mono font-semibold text-ink">{item.number}</span>
                <span className="min-w-0 flex-1 text-ink">{item.meaning}</span>
                <ChevronRightIcon size={14} className="shrink-0 self-center text-faint" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

export function LearnNewPage() {
  const data = useAgencyData();
  const [params] = useSearchParams();
  const [round, setRound] = useState(0);
  const [pastGoal, setPastGoal] = useState(params.get('anyway') === '1');
  if (!data) return <Loading />;
  return (
    <LearnSession
      key={round}
      data={data}
      skipGate={pastGoal}
      onNext={(anyway) => {
        if (anyway) setPastGoal(true);
        setRound((r) => r + 1);
      }}
    />
  );
}

function lessonsFor(data: AgencyData, chunk: Chunk): Lesson[] {
  const seen = new Set(data.settings.lessonsSeen);
  return data.deck.lessons.filter(
    (l) => !seen.has(l.id) && (!l.relatedItemIds || l.relatedItemIds.some((id) => chunk.itemIds.includes(id))),
  );
}

type Phase = 'gate' | 'lessons' | 'intro' | 'quiz' | 'done';

function LearnSession({ data, skipGate, onNext }: { data: AgencyData; skipGate: boolean; onNext: (anyway: boolean) => void }) {
  const { deck, settings } = data;
  const [chunk] = useState(() => nextChunk(deck, introducedItemIds(data.cardList)));
  const [lessons] = useState(() => (chunk ? lessonsFor(data, chunk) : []));
  const overQuota = !skipGate && itemsIntroducedToday(data.cardList, new Date()) >= settings.newItemsPerDay;
  const [phase, setPhase] = useState<Phase>(() => (overQuota ? 'gate' : lessons.length ? 'lessons' : 'intro'));
  const [lessonIdx, setLessonIdx] = useState(0);
  const [introIdx, setIntroIdx] = useState(0);
  const [queue, setQueue] = useState<string[]>([]);
  const [summary, setSummary] = useState<SessionSummary | null>(null);

  if (!chunk) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Learn" back="/learn" />
        <Panel>
          <p className="font-semibold text-ink">You've met every item.</p>
          <p className="mt-1 text-muted">Review keeps them fresh. Test is where you get a score.</p>
        </Panel>
        <LinkButton to="/review">Go to Review</LinkButton>
        <LinkButton to="/learn" variant="secondary">
          Back to Learn
        </LinkButton>
      </div>
    );
  }

  const items = chunk.itemIds.map((id) => deck.itemsById.get(id)!);
  const category = deck.categoriesById.get(chunk.categoryId)!;

  const startQuiz = async () => {
    // Speech has to be unlocked inside this tap, before the quiz reads the first question.
    unlockSpeech();
    unlockAudio();
    if (settings.speakPrompts && settings.sound === 'radio') {
      try {
        await prepareRadio();
      } catch {
        // playSound falls back to the clear voice if the radio voice does not load.
      }
    }
    await introduceItems(items);
    setQueue(interleave(items.flatMap((i) => DIRECTIONS.map((d) => cardId(i.id, d)))));
    setPhase('quiz');
  };

  if (phase === 'gate') {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Learn" back="/learn" />
        <Panel>
          <p className="font-semibold text-ink">You've reached today's goal of {settings.newItemsPerDay} new items.</p>
          <p className="mt-2 text-muted">
            Spreading new material across days helps it stick. Reviews are the best use of extra time, but you can keep going if your exam
            is close.
          </p>
        </Panel>
        <LinkButton to="/review">Do reviews instead</LinkButton>
        <Button variant="secondary" onClick={() => setPhase(lessons.length ? 'lessons' : 'intro')}>
          Learn more anyway
        </Button>
      </div>
    );
  }

  if (phase === 'lessons') {
    const lesson = lessons[lessonIdx];
    const last = lessonIdx === lessons.length - 1;
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title="A rule first"
          back="/learn"
          right={
            <span className="font-mono text-sm text-muted">
              {lessonIdx + 1}/{lessons.length}
            </span>
          }
        />
        <Panel className="border-l-4 border-l-accent">
          <h2 className="mb-3 text-xl font-bold text-ink">{lesson.title}</h2>
          <ul className="space-y-2 text-ink">
            {lesson.body.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Panel>
        <Button
          onClick={() => {
            void updateSettings({ lessonsSeen: [...new Set([...settings.lessonsSeen, lesson.id])] });
            if (last) setPhase('intro');
            else setLessonIdx((i) => i + 1);
          }}
        >
          Got it
        </Button>
      </div>
    );
  }

  if (phase === 'intro') {
    const item = items[introIdx];
    const last = introIdx === items.length - 1;
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title={category.name}
          back="/learn"
          right={
            <span className="font-mono text-sm text-muted">
              {introIdx + 1}/{items.length}
            </span>
          }
        />
        <IntroCard data={data} item={item} />
        <div className="sticky bottom-2 z-10 grid grid-cols-2 gap-2 bg-paper py-2">
          <Button variant="secondary" disabled={introIdx === 0} onClick={() => setIntroIdx((i) => i - 1)}>
            Back
          </Button>
          {last ? (
            <Button onClick={() => void startQuiz()}>Quiz me</Button>
          ) : (
            <Button onClick={() => setIntroIdx((i) => i + 1)}>Next</Button>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'quiz') {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Quick check" back="/learn" />
        <QuizRunner
          data={data}
          initialQueue={queue}
          mode="learn"
          onFinish={(s) => {
            setSummary(s);
            setPhase('done');
          }}
        />
      </div>
    );
  }

  const now = new Date();
  const hasMore = nextChunk(deck, introducedItemIds(data.cardList)) !== null;
  const goalLeft = settings.newItemsPerDay - itemsIntroducedToday(data.cardList, now);
  const reviewsReady = reviewForecast(data.cardList, now).readyNow;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Learn" />
      <SessionDone
        data={data}
        summary={summary!}
        title={`${category.name}: new set done`}
        note={`These come back in Review after a short gap, then again in a day or two. They count as remembered both ways once you get them right after that longer gap.${
          hasMore && goalLeft <= 0 ? " That's today's goal for new items done." : ''
        }`}
      >
        {hasMore && goalLeft > 0 && <Button onClick={() => onNext(false)}>Learn the next set</Button>}
        {reviewsReady > 0 && (
          <LinkButton to="/review/session" variant={hasMore && goalLeft > 0 ? 'secondary' : 'primary'}>
            Review {reviewsReady} ready question{reviewsReady === 1 ? '' : 's'}
          </LinkButton>
        )}
        {hasMore && goalLeft <= 0 && (
          <Button variant="secondary" onClick={() => onNext(true)}>
            Learn another set anyway
          </Button>
        )}
        <LinkButton to="/" variant="ghost">
          Back to Home
        </LinkButton>
      </SessionDone>
    </div>
  );
}

function IntroCard({ data, item }: { data: AgencyData; item: Item }) {
  const { deck, agency, mnemonics, settings } = data;
  const label = agency.kindLabels[item.kind].singular;
  return (
    <Panel className="flex flex-col gap-4">
      <ItemImage item={item} agency={agency} show={settings.showImages} className="mx-auto max-h-40 w-full !aspect-auto object-cover" />
      <div className="flex items-start justify-between">
        <ItemNumber item={item} agency={agency} size="xl" />
        <HearButton
          text={itemSpeech(item, label)}
          settings={settings}
          showLabel={false}
          iconSize={22}
          className="p-2 text-muted hover:text-ink"
        />
      </div>
      <div>
        <p className="text-2xl leading-tight font-semibold text-ink">{item.meaning}</p>
        <CategoryTag item={item} deck={deck} />
      </div>
      <FamilyList item={item} deck={deck} agency={agency} />
      <ConfusableHints item={item} deck={deck} agency={agency} skipFamily />
      <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} />
    </Panel>
  );
}
