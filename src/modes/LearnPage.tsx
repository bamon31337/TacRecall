import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { speak, speakableMeaning, speakableNumber, speechSupported } from '../audio/speech';
import type { AgencyConfig, Chunk, Deck, Item, Lesson } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { encodeSpec, FULL_TEST } from '../srs/practice';
import { interleave, introducedItemIds, itemsIntroducedToday, nextChunk } from '../srs/queue';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { introduceItems } from '../state/progress';
import { updateSettings } from '../state/settings';
import {
  Button,
  CategoryTag,
  inputCls,
  ItemImage,
  ItemNumber,
  LinkButton,
  Loading,
  PageHeader,
  Panel,
  ProgressBar,
  Section,
  Segmented,
} from '../ui/components';
import { ChevronRightIcon, SpeakerIcon } from '../ui/icons';
import { ConfusableHints, DisplayOptions, FamilyList, MnemonicEditor } from '../ui/ItemExtras';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

export function LearnPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <LearnHub data={data} />;
}

/** Scope choices shared by flashcards: everything, one list, or one category. */
export function scopeChoices(deck: Deck, agency: AgencyConfig): { value: string; label: string; categoryIds: string[] }[] {
  return [
    { value: 'all', label: 'Everything', categoryIds: [] },
    ...(['signal', 'code'] as const).map((k) => ({
      value: `kind:${k}`,
      label: `All ${agency.kindLabels[k].plural.toLowerCase()}`,
      categoryIds: deck.categories.filter((c) => c.kind === k).map((c) => c.id),
    })),
    ...deck.categories.map((c) => ({ value: c.id, label: c.name, categoryIds: [c.id] })),
  ];
}

function LearnHub({ data }: { data: AgencyData }) {
  const { deck, agency, settings, cardList } = data;
  const navigate = useNavigate();
  const introduced = introducedItemIds(cardList);
  const chunk = nextChunk(deck, introduced);
  const learnedToday = itemsIntroducedToday(cardList, new Date());
  const [cardScope, setCardScope] = useState('all');
  const [cardSet, setCardSet] = useState<'learned' | 'all'>(introduced.size ? 'learned' : 'all');
  const [front, setFront] = useState<'number' | 'meaning'>('number');
  const scopes = scopeChoices(deck, agency);

  const openCards = () => {
    const cats = scopes.find((s) => s.value === cardScope)!.categoryIds;
    const p = new URLSearchParams({ set: cardSet, front });
    if (cats.length) p.set('cats', cats.join(','));
    navigate(`/learn/cards?${p}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Learn" />
        <p className="text-[15px] text-muted">
          Meet items for the first time: read each one, make a memory hook, then answer a quick check. After that the item moves to{' '}
          <Link to="/review" className="font-semibold text-ink underline decoration-line underline-offset-2">
            Review
          </Link>
          , which brings it back right before you'd forget it.
        </p>
      </div>

      <Section title="Next new set" right={`new today ${learnedToday}/${settings.newItemsPerDay}`}>
        {chunk ? (
          <Panel className="flex flex-col gap-3">
            <div>
              <p className="font-semibold text-ink">{deck.categoriesById.get(chunk.categoryId)!.name}</p>
              <p className="mt-0.5 font-mono text-sm text-muted">{chunk.itemIds.map((id) => deck.itemsById.get(id)!.number).join(' · ')}</p>
            </div>
            <LinkButton to="/learn/new">
              Start, {chunk.itemIds.length} item{chunk.itemIds.length === 1 ? '' : 's'}
            </LinkButton>
          </Panel>
        ) : (
          <Panel>
            <p className="font-semibold text-ink">You've met every item.</p>
            <p className="mt-1 text-sm text-muted">Reviews and practice tests keep them fresh.</p>
          </Panel>
        )}
      </Section>

      <Section title="Or pick a category">
        <ul className="divide-y divide-line rounded-md border border-line bg-surface">
          {deck.categories.map((c) => {
            const items = deck.items.filter((i) => i.categoryId === c.id);
            const learned = items.filter((i) => introduced.has(i.id)).length;
            const complete = learned === items.length;
            return (
              <li key={c.id}>
                <Link
                  to={complete ? `/learn/cards?set=all&front=number&cats=${c.id}` : `/learn/new?category=${c.id}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-sunken"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2 text-[15px] text-ink">
                      <span className="truncate">{c.name}</span>
                      <span className="shrink-0 font-mono text-xs text-muted">
                        {learned}/{items.length}
                      </span>
                    </span>
                    <ProgressBar value={learned / items.length} className="mt-1.5" />
                  </span>
                  <span className="w-16 shrink-0 text-right text-xs font-semibold text-accent">{complete ? 'Cards' : 'Learn'}</span>
                  <ChevronRightIcon size={16} className="shrink-0 text-faint" />
                </Link>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Flashcards">
        <Panel className="flex flex-col gap-3">
          <p className="text-sm text-muted">Flip through cards with no scoring and no effect on your schedule. Good for a first look or a quick refresh.</p>
          <select className={inputCls} value={cardScope} onChange={(e) => setCardScope(e.target.value)} aria-label="Which cards">
            {scopes.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <Segmented
            value={cardSet}
            onChange={setCardSet}
            options={[
              { value: 'learned', label: "Ones I've learned" },
              { value: 'all', label: 'Include new ones' },
            ]}
          />
          <Segmented
            value={front}
            onChange={setFront}
            options={[
              { value: 'number', label: 'Show number first' },
              { value: 'meaning', label: 'Show meaning first' },
            ]}
          />
          <Button variant="secondary" onClick={openCards}>
            Open flashcards
          </Button>
        </Panel>
      </Section>

      <Section title="Test yourself">
        <div className="flex flex-col gap-2">
          <LinkButton to={`/test?${encodeSpec(FULL_TEST)}`} variant="secondary">
            Full test, all {deck.items.length} items
          </LinkButton>
          <LinkButton to="/test/new" variant="secondary">
            Build a custom test
          </LinkButton>
          <p className="text-xs text-muted">
            Tests ask each item once and show your score by category. Answers on items you've already learned update your review schedule;
            items you haven't learned yet are only scored.
          </p>
        </div>
      </Section>

      <Section title="While studying">
        <Panel>
          <DisplayOptions settings={settings} />
        </Panel>
      </Section>
    </div>
  );
}

export function LearnNewPage() {
  const data = useAgencyData();
  const [params] = useSearchParams();
  const categoryId = params.get('category') ?? undefined;
  const [round, setRound] = useState(0);
  if (!data) return <Loading />;
  return <LearnSession key={`${categoryId}-${round}`} data={data} categoryId={categoryId} onNext={() => setRound((r) => r + 1)} />;
}

function lessonsFor(data: AgencyData, chunk: Chunk): Lesson[] {
  const seen = new Set(data.settings.lessonsSeen);
  return data.deck.lessons.filter(
    (l) => !seen.has(l.id) && (!l.relatedItemIds || l.relatedItemIds.some((id) => chunk.itemIds.includes(id))),
  );
}

type Phase = 'gate' | 'lessons' | 'intro' | 'quiz' | 'done';

function LearnSession({ data, categoryId, onNext }: { data: AgencyData; categoryId?: string; onNext: () => void }) {
  const { deck, settings } = data;
  const [chunk] = useState(() => nextChunk(deck, introducedItemIds(data.cardList), categoryId));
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
          <p className="font-semibold text-ink">
            {categoryId ? `Every item in ${deck.categoriesById.get(categoryId)?.name ?? 'this category'} is learned.` : "You've met every item."}
          </p>
          <p className="mt-1 text-muted">Keep up with reviews and tests to lock them in.</p>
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
  const moreInCategory = categoryId ? nextChunk(deck, new Set([...introducedItemIds(data.cardList), ...chunk.itemIds]), categoryId) : null;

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

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Learn" />
      <SessionDone
        data={data}
        summary={summary!}
        title={`${category.name}: new set done`}
        note="These items are now in your reviews and will come back on their own schedule."
      >
        {(!categoryId || moreInCategory) && <Button onClick={onNext}>Learn the next set</Button>}
        <LinkButton to="/learn" variant="secondary">
          Back to Learn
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
            onClick={() => void speak(`${label} ${speakableNumber(item.number)}. ${speakableMeaning(item.meaning)}`, settings.speechRate)}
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
