import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { speak, speakableMeaning, speakableNumber, speechSupported } from '../audio/speech';
import { lookalikeGroups } from '../data/groups';
import type { AgencyConfig, Chunk, Item, Lesson } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { interleave, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { reviewForecast } from '../srs/stats';
import { useAgencyData, type AgencyData } from '../state/hooks';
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
import { ChevronRightIcon, SpeakerIcon } from '../ui/icons';
import { ConfusableHints, FamilyList, lookupPath, MnemonicEditor, RulesList } from '../ui/ItemExtras';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

export function LearnPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <LearnHub data={data} />;
}

function LearnHub({ data }: { data: AgencyData }) {
  const { deck, settings, cardList } = data;
  const now = new Date();
  const introduced = introducedItemIds(cardList);
  const chunk = nextChunk(deck, introduced);
  const learnedToday = itemsIntroducedToday(cardList, now);
  const goal = settings.newItemsPerDay;
  const leftToday = Math.max(0, goal - learnedToday);
  const readyReviews = reviewForecast(cardList, now).readyNow;
  const setNumber = chunk ? deck.chunks.findIndex((c) => c.id === chunk.id) + 1 : deck.chunks.length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Learn" />
        <p className="text-[15px] text-muted">
          First meeting only. Each set shows a few new items, lets you write a memory hook, then checks you both ways. After that,{' '}
          <Link to="/review" className="font-semibold text-ink underline decoration-line underline-offset-2">
            Review
          </Link>{' '}
          brings them back on a schedule. A score lives on{' '}
          <Link to="/test" className="font-semibold text-ink underline decoration-line underline-offset-2">
            Test
          </Link>
          .
        </p>
      </div>

      <Section title="Your next set" right={chunk ? `set ${setNumber} of ${deck.chunks.length}` : undefined}>
        {chunk ? (
          <Panel className="flex flex-col gap-3">
            <div>
              <p className="font-semibold text-ink">{deck.categoriesById.get(chunk.categoryId)!.name}</p>
              <p className="mt-0.5 font-mono text-sm text-muted">{chunk.itemIds.map((id) => deck.itemsById.get(id)!.number).join(' · ')}</p>
            </div>
            <LinkButton to="/learn/new" variant={readyReviews && !leftToday ? 'secondary' : 'primary'}>
              Start, {chunk.itemIds.length} item{chunk.itemIds.length === 1 ? '' : 's'}
            </LinkButton>
            <p className="text-xs text-muted">
              We pick the next unread set in a fixed order so you don&apos;t have to. Letter variants stay together (28, 28A–28D), and
              signals and codes take turns. Picking a favorite category yourself would make a handful feel easy without making them last.
            </p>
          </Panel>
        ) : (
          <Panel>
            <p className="font-semibold text-ink">You've met all {deck.items.length} items.</p>
            <p className="mt-1 text-sm text-muted">Review keeps them fresh. Test is where you get a score.</p>
          </Panel>
        )}
      </Section>

      {chunk && (
        <Section title="Daily goal" right={`${Math.min(learnedToday, goal)} of ${goal} new today`}>
          <ProgressBar value={learnedToday / goal} neutral />
          <p className="mt-2 text-sm text-muted">
            {leftToday
              ? `Home's Learn number is this leftover: ${leftToday} of today's ${goal}. `
              : "Today's new-item goal is done. You can keep going, but extra time is better spent on Review. "}
            Spreading new items over several days helps them stick. Change the goal in Settings.
          </p>
          {readyReviews > 0 && (
            <Link to="/review" className="mt-3 flex items-center justify-between rounded-md border border-line bg-surface px-4 py-3 text-sm">
              <span className="text-ink">
                <span className="font-semibold">{readyReviews} review question{readyReviews === 1 ? '' : 's'}</span> ready. Do those first;
                they're the ones about to slip.
              </span>
              <ChevronRightIcon size={16} className="shrink-0 text-faint" />
            </Link>
          )}
        </Section>
      )}

      <SideBySide deck={deck} agency={data.agency} />

      <Section title="Rules to remember">
        <RulesList lessons={deck.lessons} />
      </Section>
    </div>
  );
}

function SideBySide({ deck, agency }: { deck: AgencyData['deck']; agency: AgencyConfig }) {
  const families = [...deck.families.values()]
    .filter((f) => f.itemIds.length >= 2)
    .sort((a, b) => a.base - b.base || a.kind.localeCompare(b.kind));
  const lookalikes = lookalikeGroups(deck)
    .map((ids) => ids.map((id) => deck.itemsById.get(id)!))
    .sort((a, b) => a[0].base - b[0].base || a[0].kind.localeCompare(b[0].kind));
  if (!families.length && !lookalikes.length) return null;

  return (
    <Section title="Side by side">
      <p className="mb-3 text-sm text-muted">
        Letter variants, and the other numbers that get mixed up. Read the differences. Two choices would be too easy, and the exam asks you to write the answer.
      </p>
      <ul className="divide-y divide-line rounded-md border border-line bg-surface">
        {families.length > 0 && (
          <Fold title="Letter families" hint={`${families.length} groups of the same number`}>
            {families.map((f) => {
              const items = f.itemIds.map((id) => deck.itemsById.get(id)!);
              return (
                <Group key={f.id} label={`${agency.kindLabels[f.kind].singular} ${items.map((i) => i.number).join(' · ')}`}>
                  {items.map((item) => (
                    <MemberRow key={item.id} item={item} />
                  ))}
                </Group>
              );
            })}
          </Fold>
        )}
        {lookalikes.length > 0 && (
          <Fold title="Look-alikes" hint={`${lookalikes.length} sets that are easy to mix up`}>
            {lookalikes.map((items) => {
              const mixed = new Set(items.map((i) => i.kind)).size > 1;
              const label = items.map((i) => (mixed ? `${agency.kindLabels[i.kind].singular} ${i.number}` : i.number)).join(' · ');
              return (
                <Group key={items.map((i) => i.id).join()} label={label}>
                  {items.map((item) => (
                    <MemberRow key={item.id} item={item} kind={mixed ? agency.kindLabels[item.kind].singular : undefined} />
                  ))}
                </Group>
              );
            })}
          </Fold>
        )}
      </ul>
    </Section>
  );
}

function Fold({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <li>
      <details className="group px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ink">{title}</span>
            <span className="mt-0.5 block text-xs text-muted">{hint}</span>
          </span>
          <ChevronRightIcon size={16} className="shrink-0 text-faint transition group-open:rotate-90" />
        </summary>
        <div className="mt-3 flex flex-col gap-4 border-t border-line pt-3">{children}</div>
      </details>
    </li>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="font-mono text-xs font-semibold text-muted">{label}</p>
      <ul className="mt-1">{children}</ul>
    </div>
  );
}

function MemberRow({ item, kind }: { item: Item; kind?: string }) {
  return (
    <li>
      <Link to={lookupPath(item)} className="flex items-baseline gap-3 py-2 text-sm">
        <span className="shrink-0 font-mono font-semibold text-ink">
          {kind ? `${kind} ` : ''}
          {item.number}
        </span>
        <span className="min-w-0 flex-1 text-muted">{item.meaning}</span>
        <ChevronRightIcon size={14} className="shrink-0 self-center text-faint" />
      </Link>
    </li>
  );
}

export function LearnNewPage() {
  const data = useAgencyData();
  const [round, setRound] = useState(0);
  if (!data) return <Loading />;
  return <LearnSession key={round} data={data} onNext={() => setRound((r) => r + 1)} />;
}

function lessonsFor(data: AgencyData, chunk: Chunk): Lesson[] {
  const seen = new Set(data.settings.lessonsSeen);
  return data.deck.lessons.filter(
    (l) => !seen.has(l.id) && (!l.relatedItemIds || l.relatedItemIds.some((id) => chunk.itemIds.includes(id))),
  );
}

type Phase = 'gate' | 'lessons' | 'intro' | 'quiz' | 'done';

function LearnSession({ data, onNext }: { data: AgencyData; onNext: () => void }) {
  const { deck, settings } = data;
  const [chunk] = useState(() => nextChunk(deck, introducedItemIds(data.cardList)));
  const [lessons] = useState(() => (chunk ? lessonsFor(data, chunk) : []));
  const overQuota = itemsIntroducedToday(data.cardList, new Date()) >= settings.newItemsPerDay;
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
        <PageHeader title="A rule first" back="/learn" />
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
        <div className="grid grid-cols-2 gap-2">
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
        note={`These items now come back in Review, first in a day or two. They count as remembered both ways once you get them right after that gap.${
          hasMore && goalLeft <= 0 ? " That's today's goal for new items done." : ''
        }`}
      >
        {hasMore && goalLeft > 0 && <Button onClick={onNext}>Learn the next set</Button>}
        {reviewsReady > 0 && (
          <LinkButton to="/review/session" variant={hasMore && goalLeft > 0 ? 'secondary' : 'primary'}>
            Review {reviewsReady} ready question{reviewsReady === 1 ? '' : 's'}
          </LinkButton>
        )}
        {hasMore && goalLeft <= 0 && (
          <Button variant="secondary" onClick={onNext}>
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
      <ItemImage item={item} agency={agency} show={settings.showImages} />
      <div className="flex items-start justify-between">
        <ItemNumber item={item} agency={agency} size="xl" />
        {speechSupported() && (
          <button
            type="button"
            className="p-2 text-muted hover:text-ink"
            aria-label="Hear it"
            onClick={() => void speak(`${label} ${speakableNumber(item.number)}. ${speakableMeaning(item.meaning)}`, settings.speechRate, settings.speaker)}
          >
            <SpeakerIcon size={22} />
          </button>
        )}
      </div>
      <div>
        <p className="text-2xl leading-tight font-semibold text-ink">{item.meaning}</p>
        <CategoryTag item={item} deck={deck} />
      </div>
      <FamilyList item={item} deck={deck} agency={agency} />
      <ConfusableHints item={item} deck={deck} agency={agency} />
      <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} />
    </Panel>
  );
}
