import { useCallback, useEffect, useRef, useState } from 'react';
import { squelch, startStatic, stopStatic, type StaticLevel } from '../audio/radio';
import { promptSpeech, speak, speechSupported, stopSpeaking } from '../audio/speech';
import type { Item } from '../data/types';
import { parseCardId } from '../data/types';
import { gradeMeaning, gradeNumber } from '../srs/grading';
import { buildQuestion, type Question } from '../srs/questions';
import { comesBackSoon, requeue } from '../srs/queue';
import { chooseFormat, ratingFor } from '../srs/scheduler';
import type { AnswerFormat, CardRecord, Outcome, StudyMode } from '../srs/types';
import type { AgencyData } from '../state/hooks';
import { recordAnswer } from '../state/progress';
import { Button, CategoryTag, ItemNumber, KindBadge } from '../ui/components';
import { ConfusableHints, MnemonicEditor } from '../ui/ItemExtras';

export interface SessionSummary {
  answered: number;
  correct: number;
  missedItemIds: string[];
}

export interface AnswerEvent {
  correct: boolean;
  timedOut: boolean;
}

interface Props {
  data: AgencyData;
  initialQueue: string[];
  mode: StudyMode;
  forceFormat?: AnswerFormat;
  /** Restricts multiple-choice distractors to these items. */
  pool?: Item[];
  /** Put cards with short learning steps back into the session (off for drills with repeated queues). */
  requeueLearning?: boolean;
  /** Audio mode: the prompt is heard, not shown, until answered. */
  audio?: { staticLevel: StaticLevel; rate: number };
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
  audio,
  questionTimeMs,
  stopped = false,
  onAnswer,
  onFinish,
}: Props) {
  const { deck, agency, settings } = data;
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
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const shownAt = useRef(performance.now());
  const summary = useRef<SessionSummary>({ answered: 0, correct: 0, missedItemIds: [] });
  const inputRef = useRef<HTMLInputElement>(null);

  const kindLabel = question ? agency.kindLabels[question.item.kind].singular : '';
  const promptHidden = !!audio && !pending;

  const playPrompt = useCallback(async () => {
    if (!question) return;
    const text = promptSpeech(question.item, question.direction, agency.kindLabels[question.item.kind].singular);
    if (audio) {
      squelch(audio.staticLevel);
      startStatic(audio.staticLevel);
      await speak(text, audio.rate * settings.speechRate);
      stopStatic();
      squelch(audio.staticLevel);
    } else {
      await speak(text, settings.speechRate);
    }
  }, [question, agency, audio, settings.speechRate]);

  useEffect(() => {
    if (!question) return;
    shownAt.current = performance.now();
    setTyped('');
    if (audio || settings.speakPrompts) void playPrompt();
    if (question.format === 'typed') setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      stopSpeaking();
      stopStatic();
    };
    // Runs only when a new question appears, not when settings or audio options change.
  }, [question]);

  const advance = useCallback(
    async (p: Pending, override: boolean) => {
      if (!question || busy) return;
      setBusy(true);
      const correct = p.outcome !== 'wrong' || override;
      const grade = ratingFor({ outcome: p.outcome, format: question.format, direction: question.direction, ms: p.ms, overridden: override });
      const updated = await recordAnswer({
        item: question.item,
        direction: question.direction,
        grade,
        outcome: override ? 'close' : p.outcome,
        format: question.format,
        mode,
        ms: p.ms,
      });
      savedRef.current.set(updated.id, updated);
      summary.current.answered++;
      if (correct) summary.current.correct++;
      else if (!summary.current.missedItemIds.includes(question.item.id)) summary.current.missedItemIds.push(question.item.id);

      const next = requeueLearning ? requeue(queue, question.cardId, comesBackSoon(updated, new Date())) : queue.slice(1);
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
    [question, busy, mode, requeueLearning, queue, onFinish, makeQuestion],
  );

  const submit = useCallback(
    (outcome: Outcome, given: string, timedOut = false) => {
      if (!question || pending || stopped) return;
      const p: Pending = { outcome, given, ms: performance.now() - shownAt.current, timedOut };
      setPending(p);
      onAnswer?.({ correct: outcome !== 'wrong', timedOut });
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

  const submitTyped = () => {
    if (pending) return;
    const outcome = direction === 'forward' ? gradeMeaning(typed, question.expected) : gradeNumber(typed, question.expected);
    submit(outcome, typed);
  };

  const remaining = queue.length;

  return (
    <div className="flex flex-col gap-4">
      {!speed && (
        <div className="flex items-center justify-between text-sm text-slate-400">
          <span>{remaining} to go</span>
          <span>
            {summary.current.correct}/{summary.current.answered} correct
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
        {promptHidden ? (
          <div className="flex flex-col items-center gap-3 py-4">
            <span className="text-5xl" aria-hidden>
              📻
            </span>
            <p className="text-slate-300">
              {direction === 'forward' ? `Listen for the ${kindLabel.toLowerCase()} number.` : `Listen, then pick the ${kindLabel.toLowerCase()}.`}
            </p>
            <Button variant="secondary" onClick={() => void playPrompt()}>
              Replay
            </Button>
          </div>
        ) : direction === 'forward' ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <ItemNumber item={item} agency={agency} size="xl" />
            <p className="text-slate-400">What does it mean?</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-2">
            <KindBadge item={item} agency={agency} />
            <p className="text-2xl font-semibold text-white">{item.meaning}</p>
            <p className="text-slate-400">Which {kindLabel.toLowerCase()} is this?</p>
          </div>
        )}
        {!audio && speechSupported() && !pending && (
          <button type="button" onClick={() => void playPrompt()} className="mt-2 text-sm text-slate-500 hover:text-slate-300">
            🔊 Hear it
          </button>
        )}
      </div>

      {question.format === 'choice' ? (
        <div className={`grid gap-2 ${direction === 'reverse' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {question.options.map((o) => {
            const chosen = pending?.given === o.id;
            let cls = 'border-slate-700 bg-slate-800 text-slate-100';
            if (pending && o.correct) cls = 'border-emerald-500 bg-emerald-900/50 text-emerald-100';
            else if (pending && chosen) cls = 'border-rose-500 bg-rose-900/50 text-rose-100';
            else if (pending) cls = 'border-slate-800 bg-slate-900 text-slate-500';
            return (
              <button
                key={o.id}
                type="button"
                disabled={!!pending || stopped}
                onClick={() => submit(o.correct ? 'correct' : 'wrong', o.id)}
                className={`rounded-xl border px-4 py-4 font-medium transition active:scale-[0.98] ${cls} ${
                  direction === 'reverse' ? 'text-center font-mono text-2xl' : 'text-left'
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
            placeholder={direction === 'forward' ? 'Type the meaning' : `Type the ${kindLabel.toLowerCase()} number`}
            autoCapitalize={direction === 'reverse' ? 'characters' : 'none'}
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-4 text-lg text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-70"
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
        <div className={`rounded-xl p-3 text-center font-semibold ${pending.outcome === 'wrong' ? 'bg-rose-900/60 text-rose-100' : 'bg-emerald-900/60 text-emerald-100'}`}>
          {pending.outcome === 'wrong'
            ? `${pending.timedOut ? 'Time! ' : ''}${kindLabel} ${item.number} = ${item.meaning}`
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
  const { deck, agency, mnemonics } = data;
  const { item } = question;
  const wrong = pending.outcome === 'wrong' && !overridden;
  const continueRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    continueRef.current?.focus({ preventScroll: true });
    boxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div
      ref={boxRef}
      className={`flex scroll-mt-4 flex-col gap-3 rounded-2xl border p-4 ${wrong ? 'border-rose-800 bg-rose-950/40' : 'border-emerald-800 bg-emerald-950/40'}`}
    >
      <p className={`text-lg font-bold ${wrong ? 'text-rose-200' : 'text-emerald-200'}`}>
        {wrong ? 'Not quite' : pending.outcome === 'close' || overridden ? 'Close enough' : 'Correct'}
      </p>
      {question.format === 'typed' && pending.given && pending.outcome !== 'correct' && (
        <p className="text-sm text-slate-300">
          You typed: <span className="font-medium text-white">{pending.given}</span>
        </p>
      )}
      <div className="rounded-lg bg-slate-900/70 p-3">
        <ItemNumber item={item} agency={agency} />
        <p className="mt-1 text-lg font-semibold text-white">{item.meaning}</p>
        <CategoryTag item={item} deck={deck} />
      </div>
      <div className="flex gap-2">
        {question.format === 'typed' && pending.outcome === 'wrong' && pending.given && !overridden && (
          <Button variant="secondary" onClick={onOverride} className="flex-1">
            I was right
          </Button>
        )}
        <Button ref={continueRef} onClick={onContinue} disabled={busy} className="flex-1">
          Continue
        </Button>
      </div>
      {(wrong || pending.outcome === 'close') && <ConfusableHints item={item} deck={deck} agency={agency} />}
      <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} compact />
    </div>
  );
}
