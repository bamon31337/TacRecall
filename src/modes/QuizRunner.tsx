import { useCallback, useEffect, useRef, useState } from 'react';
import { itemSpeech, playSound, promptSpeech, speechSupported, stopSpeaking } from '../audio/speech';
import type { Item } from '../data/types';
import { hasCrossKindTwin, parseCardId } from '../data/types';
import { gradeMeaning, gradeNumber } from '../srs/grading';
import { buildQuestion, type Question } from '../srs/questions';
import { comesBackSoon, requeue } from '../srs/queue';
import { chooseFormat, ratingFor } from '../srs/scheduler';
import type { CardRecord, Outcome, StudyMode } from '../srs/types';
import type { AgencyData } from '../state/hooks';
import { recordAnswer } from '../state/progress';
import { Button, CategoryTag, inputCls, ItemImage, ItemNumber, KindBadge, reveal } from '../ui/components';
import { HearButton } from '../ui/HearButton';
import { RadioIcon, SpeakerIcon } from '../ui/icons';
import { ConfusableHints, MnemonicEditor } from '../ui/ItemExtras';

export interface QuestionResult {
  itemId: string;
  cardId: string;
  correct: boolean;
}

export interface SessionSummary {
  answered: number;
  correct: number;
  missedItemIds: string[];
  results: QuestionResult[];
}

export function emptySummary(): SessionSummary {
  return { answered: 0, correct: 0, missedItemIds: [], results: [] };
}

export function addResult(s: SessionSummary, r: QuestionResult): void {
  s.answered++;
  s.results.push(r);
  if (r.correct) s.correct++;
  else if (!s.missedItemIds.includes(r.itemId)) s.missedItemIds.push(r.itemId);
}

export interface AnswerEvent {
  itemId: string;
  correct: boolean;
  timedOut: boolean;
}

interface Props {
  data: AgencyData;
  initialQueue: string[];
  mode: StudyMode;
  forceFormat?: 'choice' | 'typed';
  /** Restricts multiple-choice distractors to these items. */
  pool?: Item[];
  /** Put cards with short learning steps back into the session (off for drills with repeated queues). */
  requeueLearning?: boolean;
  /** When false, answers on items not yet learned are scored but don't create or schedule cards. */
  recordUnlearned?: boolean;
  /** Audio mode: the prompt is heard, not shown, until answered. */
  audio?: { channel: 'clear' | 'radio'; rate: number };
  /** Speed drill: per-question time limit and automatic advance. */
  questionTimeMs?: number;
  stopped?: boolean;
  onAnswer?: (e: AnswerEvent) => void;
  onFinish: (s: SessionSummary) => void;
}

interface Pending {
  outcome: Outcome;
  given: string;
  ms: number;
  timedOut: boolean;
}

export function QuizRunner({
  data,
  initialQueue,
  mode,
  forceFormat,
  pool,
  requeueLearning = true,
  recordUnlearned = true,
  audio,
  questionTimeMs,
  stopped = false,
  onAnswer,
  onFinish,
}: Props) {
  const { deck, agency, settings, mnemonics } = data;
  const speed = questionTimeMs !== undefined;
  // Read through a ref so saving an answer doesn't rebuild (and reshuffle) the visible question.
  const cardsRef = useRef(data.cards);
  cardsRef.current = data.cards;
  const savedRef = useRef(new Map<string, CardRecord>());

  const makeQuestion = useCallback(
    (id: string): Question => {
      const { itemId, direction } = parseCardId(id);
      const item = deck.itemsById.get(itemId)!;
      const card = savedRef.current.get(id) ?? cardsRef.current.get(id);
      const format = forceFormat ?? chooseFormat(card?.fsrs, settings.answerMode);
      return buildQuestion(deck, item, direction, format, Math.random, pool);
    },
    [deck, forceFormat, pool, settings.answerMode],
  );

  const [queue, setQueue] = useState(initialQueue);
  const [question, setQuestion] = useState<Question | null>(() => (initialQueue[0] ? makeQuestion(initialQueue[0]) : null));
  const [pending, setPending] = useState<Pending | null>(null);
  const [overridden, setOverridden] = useState(false);
  const [peeked, setPeeked] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(performance.now());
  const summary = useRef<SessionSummary>(emptySummary());
  const inputRef = useRef<HTMLInputElement>(null);

  const promptHidden = !!audio && !pending;

  const playPrompt = useCallback(async () => {
    if (!question) return;
    const text = promptSpeech(question.item, question.direction, agency.kindLabels[question.item.kind].singular);
    const rate = (audio?.rate ?? 1) * settings.speechRate;
    // A radio round picks its own channel. Everywhere else, Hear it uses Settings.
    await playSound(text, { sound: audio?.channel ?? settings.sound, rate, speaker: settings.speaker });
  }, [question, agency, audio, settings.sound, settings.speechRate, settings.speaker]);

  useEffect(() => {
    if (!question) return;
    shownAt.current = performance.now();
    setTyped('');
    setPeeked(false);
    if (audio || settings.speakPrompts) void playPrompt();
    if (question.format === 'typed') setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      stopSpeaking();
    };
    // Runs only when a new question appears, not when settings or audio options change.
  }, [question]);

  const advance = useCallback(
    async (p: Pending, override: boolean) => {
      if (!question || busy) return;
      setBusy(true);
      const correct = p.outcome !== 'wrong' || override;
      const known = savedRef.current.has(question.cardId) || cardsRef.current.has(question.cardId);
      let updated: CardRecord | null = null;
      if (recordUnlearned || known) {
        const grade = ratingFor({
          outcome: p.outcome,
          format: question.format,
          direction: question.direction,
          ms: p.ms,
          overridden: override,
          usedHint: peeked,
        });
        updated = await recordAnswer({
          item: question.item,
          direction: question.direction,
          grade,
          outcome: override ? 'close' : p.outcome,
          format: question.format,
          mode,
          ms: p.ms,
        });
        savedRef.current.set(updated.id, updated);
      }
      addResult(summary.current, { itemId: question.item.id, cardId: question.cardId, correct });

      const next = requeueLearning
        ? requeue(queue, question.cardId, updated !== null && comesBackSoon(updated, new Date()))
        : queue.slice(1);
      setQueue(next);
      setPending(null);
      setOverridden(false);
      setBusy(false);
      if (!next.length) {
        setQuestion(null);
        onFinish({ ...summary.current });
      } else {
        setQuestion(makeQuestion(next[0]));
      }
    },
    [question, busy, recordUnlearned, peeked, mode, requeueLearning, queue, onFinish, makeQuestion],
  );

  const submit = useCallback(
    (outcome: Outcome, given: string, timedOut = false) => {
      if (!question || pending || stopped) return;
      const p: Pending = { outcome, given, ms: performance.now() - shownAt.current, timedOut };
      setPending(p);
      onAnswer?.({ itemId: question.item.id, correct: outcome !== 'wrong', timedOut });
      if (speed) setTimeout(() => void advance(p, false), outcome === 'wrong' ? 1400 : 450);
    },
    [question, pending, stopped, onAnswer, speed, advance],
  );

  // The parent re-renders constantly during a timed round, so read the latest submit through a ref
  // instead of restarting the per-question timer on every render.
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    if (!speed || !question || pending || stopped) return;
    const t = setTimeout(() => submitRef.current('wrong', '', true), questionTimeMs);
    return () => clearTimeout(t);
  }, [speed, question, pending, stopped, questionTimeMs]);

  if (!question) return null;
  const { item, direction } = question;
  // The kind is only shown when the meaning alone can't tell you which list to answer from.
  const showKind = hasCrossKindTwin(deck, item);
  const hook = mnemonics.get(item.id);
  const canPeek = settings.hookDisplay === 'hint' && !!hook && !pending && !speed && !promptHidden;

  const submitTyped = () => {
    if (pending) return;
    const outcome = direction === 'forward' ? gradeMeaning(typed, question.expected) : gradeNumber(typed, question.expected);
    submit(outcome, typed);
  };

  return (
    <div className="flex flex-col gap-4">
      {!speed && (
        <div className="flex items-center justify-between font-mono text-xs text-muted">
          <span>{queue.length} to go</span>
          <span>{summary.current.answered > 0 ? `${summary.current.correct}/${summary.current.answered} correct` : ''}</span>
        </div>
      )}

      <div className="rounded-md border border-line bg-surface px-5 py-6 text-center">
        {promptHidden ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <RadioIcon size={40} className="text-muted" />
            <p className="text-muted">{direction === 'forward' ? 'Listen for the number.' : 'Listen, then pick the number.'}</p>
            <Button variant="secondary" onClick={() => void playPrompt()}>
              Replay
            </Button>
          </div>
        ) : direction === 'forward' ? (
          <div className="flex flex-col items-center gap-2">
            {showKind && <KindBadge item={item} agency={agency} />}
            <span className="font-mono text-7xl font-semibold tracking-tight text-ink">{item.number}</span>
            <p className="label mt-1">What does it mean?</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <ItemImage item={item} agency={agency} show={settings.showImages} className="mx-auto w-full max-w-[260px]" />
            {showKind && <KindBadge item={item} agency={agency} />}
            <p className="text-[26px] leading-tight font-semibold text-ink">{item.meaning}</p>
            <p className="label">What's the number?</p>
          </div>
        )}
        {!audio && speechSupported() && !pending && (
          <button type="button" onClick={() => void playPrompt()} className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
            <SpeakerIcon size={16} /> Hear it
          </button>
        )}
      </div>

      {canPeek &&
        (peeked ? (
          <div className="rounded-md border border-dashed border-line bg-paper p-3 text-[15px]">
            <span className="label mb-1 block">Your memory hook</span>
            {hook}
          </div>
        ) : (
          <button type="button" className="self-center text-sm font-semibold text-accent" onClick={() => setPeeked(true)}>
            Show my memory hook
          </button>
        ))}

      {question.format === 'choice' ? (
        <div className={`grid gap-2 ${direction === 'reverse' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {question.options.map((o) => {
            const chosen = pending?.given === o.id;
            let cls = 'border-line bg-surface text-ink hover:border-muted';
            if (pending && o.correct) cls = 'border-good bg-good-soft text-ink';
            else if (pending && chosen) cls = 'border-bad bg-bad-soft text-ink';
            else if (pending) cls = 'border-line bg-surface text-faint';
            return (
              <button
                key={o.id}
                type="button"
                disabled={!!pending || stopped}
                onClick={() => submit(o.correct ? 'correct' : 'wrong', o.id)}
                className={`rounded-md border px-4 py-3.5 transition active:translate-y-px ${cls} ${
                  direction === 'reverse' ? 'text-center font-mono text-2xl font-semibold' : 'text-left text-[16px]'
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitTyped();
          }}
          className="flex flex-col gap-2"
        >
          <input
            ref={inputRef}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={!!pending || stopped}
            placeholder={direction === 'forward' ? 'Type the meaning' : 'Type the number'}
            autoCapitalize={direction === 'reverse' ? 'characters' : 'none'}
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            className={`${inputCls} py-4 text-lg ${direction === 'reverse' ? 'font-mono' : ''}`}
          />
          {!pending && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => submit('wrong', '')}>
                I don't know
              </Button>
              <Button type="submit" disabled={!typed.trim()}>
                Check
              </Button>
            </div>
          )}
        </form>
      )}

      {pending && !speed && peeked && pending.outcome !== 'wrong' && (
        <p className="text-center text-xs text-muted">You used your hook, so this counts as a harder recall.</p>
      )}

      {pending && !speed && (
        <Feedback
          data={data}
          question={question}
          pending={pending}
          overridden={overridden}
          onOverride={() => setOverridden(true)}
          onContinue={() => void advance(pending, overridden)}
          busy={busy}
        />
      )}

      {pending && speed && (
        <div
          className={`rounded-md border p-3 text-center font-semibold ${pending.outcome === 'wrong' ? 'border-bad bg-bad-soft' : 'border-good bg-good-soft'}`}
        >
          {pending.outcome === 'wrong'
            ? `${pending.timedOut ? 'Time. ' : ''}${agency.kindLabels[item.kind].singular} ${item.number} = ${item.meaning}`
            : 'Correct'}
        </div>
      )}
    </div>
  );
}

function Feedback({
  data,
  question,
  pending,
  overridden,
  onOverride,
  onContinue,
  busy,
}: {
  data: AgencyData;
  question: Question;
  pending: Pending;
  overridden: boolean;
  onOverride: () => void;
  onContinue: () => void;
  busy: boolean;
}) {
  const { deck, agency, mnemonics, settings } = data;
  const { item } = question;
  const wrong = pending.outcome === 'wrong' && !overridden;
  const continueRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    continueRef.current?.focus({ preventScroll: true });
    reveal(continueRef.current);
  }, []);
  const hasImage = settings.showImages && !!agency.imageFor(item);

  return (
    <div ref={boxRef} className={`flex scroll-mt-4 flex-col gap-3 rounded-md border-l-4 bg-surface p-4 ${wrong ? 'border-bad' : 'border-good'}`}>
      <p className={`text-lg font-bold ${wrong ? 'text-bad' : 'text-good'}`}>
        {wrong ? 'Not quite' : overridden ? 'Marked right' : pending.outcome === 'close' ? 'Close enough' : 'Correct'}
      </p>
      {question.format === 'typed' && pending.given && pending.outcome !== 'correct' && (
        <p className="text-sm text-muted">
          You typed: <span className="font-medium text-ink">{pending.given}</span>
        </p>
      )}
      <div className={`flex gap-3 ${hasImage ? 'items-start' : ''}`}>
        {hasImage && <ItemImage item={item} agency={agency} show className="w-28 shrink-0" />}
        <div className="min-w-0">
          <ItemNumber item={item} agency={agency} />
          <p className="mt-0.5 text-lg leading-snug font-semibold text-ink">{item.meaning}</p>
          <CategoryTag item={item} deck={deck} />
        </div>
      </div>
      <HearButton text={itemSpeech(item, agency.kindLabels[item.kind].singular)} settings={settings} />
      <div className="flex gap-2">
        {pending.outcome === 'wrong' && pending.given && !overridden && (
          <Button variant="secondary" onClick={onOverride} className="flex-1">
            {question.format === 'choice' ? 'I mis-tapped' : 'I was right'}
          </Button>
        )}
        <Button ref={continueRef} onClick={onContinue} disabled={busy} className="flex-1">
          Continue
        </Button>
      </div>
      {(wrong || pending.outcome === 'close') && <ConfusableHints item={item} deck={deck} agency={agency} />}
      {settings.hookDisplay !== 'off' && <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} compact />}
    </div>
  );
}
