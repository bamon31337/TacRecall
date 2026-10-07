import { useState } from 'react';
import { speak, speakableMeaning, speakableNumber, speechSupported } from '../audio/speech';
import type { Chunk, Item, Lesson } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { interleave, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { introduceItems } from '../state/progress';
import { updateSettings } from '../state/settings';
import { Button, CategoryTag, ItemNumber, LinkButton, Loading, PageHeader, Panel } from '../ui/components';
import { ConfusableHints, FamilyList, MnemonicEditor } from '../ui/ItemExtras';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

export function LearnPage() {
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
        <PageHeader title="Learn" />
        <Panel className="text-center">
          <p className="text-4xl" aria-hidden>
            🎓
          </p>
          <p className="mt-2 font-semibold text-white">You've been introduced to every item.</p>
          <p className="mt-1 text-slate-400">Keep up with daily reviews and drills to lock them in.</p>
        </Panel>
        <LinkButton to="/review">Go to reviews</LinkButton>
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
        <PageHeader title="Learn" back="/" />
        <Panel>
          <p className="font-semibold text-white">You've reached today's goal of {settings.newItemsPerDay} new items.</p>
          <p className="mt-2 text-slate-300">
            Spacing new material across days helps it stick. Doing your reviews is the best use of extra time, but you can keep going if
            your exam is close.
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
        <PageHeader title="Quick rule" back="/" />
        <Panel>
          <h2 className="mb-3 text-xl font-bold text-amber-300">{lesson.title}</h2>
          <ul className="space-y-2 text-slate-200">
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
        <PageHeader title="New items" back="/" right={<span className="text-sm text-slate-400">{introIdx + 1} / {items.length}</span>} />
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
        <PageHeader title="Check yourself" back="/" />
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

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Learn" />
      <SessionDone data={data} summary={summary!} title={`${category.name}: learned`}>
        <Button onClick={onNext}>Learn the next set</Button>
        <LinkButton to="/" variant="secondary">
          Done for now
        </LinkButton>
      </SessionDone>
    </div>
  );
}

function IntroCard({ data, item }: { data: AgencyData; item: Item }) {
  const { deck, agency, mnemonics, settings } = data;
  const label = agency.kindLabels[item.kind].singular;
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <ItemNumber item={item} agency={agency} size="xl" />
        {speechSupported() && (
          <button
            type="button"
            className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:text-white"
            aria-label="Hear it"
            onClick={() => void speak(`${label} ${speakableNumber(item.number)}. ${speakableMeaning(item.meaning)}`, settings.speechRate)}
          >
            🔊
          </button>
        )}
      </div>
      <p className="text-2xl font-semibold text-white">{item.meaning}</p>
      <CategoryTag item={item} deck={deck} />
      <FamilyList item={item} deck={deck} agency={agency} />
      <ConfusableHints item={item} deck={deck} agency={agency} />
      <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} />
    </Panel>
  );
}
