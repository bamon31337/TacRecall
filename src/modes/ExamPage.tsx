import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { hasCrossKindTwin } from '../data/types';
import { buildExam, examScore, gradeExamAnswer, type ExamAnswer, type ExamDirection, type ExamQuestion } from '../srs/exam';
import { ratingFor } from '../srs/scheduler';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { recordAnswer } from '../state/progress';
import { addTestResult, lastExam, updateTestResult } from '../state/settings';
import { Button, formatWhen, inputCls, KindBadge, LinkButton, Loading, PageHeader, Panel, pct, ProgressBar, Section, Segmented } from '../ui/components';
import { CategoryBreakdown } from './SessionDone';

interface Finished {
  answers: ExamAnswer[];
  questionCount: number;
  at: string;
}

export function ExamPage() {
  const data = useAgencyData();
  const [params] = useSearchParams();
  const back = params.get('from') === 'home' ? '/' : '/review';
  const [direction, setDirection] = useState<ExamDirection>('forward');
  const [questions, setQuestions] = useState<ExamQuestion[] | null>(null);
  const [finished, setFinished] = useState<Finished | null>(null);
  if (!data) return <Loading />;

  if (finished) {
    return (
      <ExamResults
        data={data}
        finished={finished}
        back={back}
        onAgain={() => {
          setFinished(null);
          setQuestions(null);
        }}
      />
    );
  }

  if (questions) {
    return (
      <ExamRun
        data={data}
        questions={questions}
        onCancel={() => setQuestions(null)}
        onFinish={async (answers) => {
          const at = new Date().toISOString();
          const { correct } = examScore(answers);
          const early = answers.length < questions.length;
          await addTestResult({
            agencyId: data.deck.agencyId,
            at,
            label: early ? `Final exam (${answers.length} of ${questions.length})` : 'Final exam',
            correct,
            total: answers.length,
            kind: 'exam',
            missedItemIds: answers.filter((a) => a.outcome === 'wrong').map((a) => a.item.id),
          });
          setFinished({ answers, questionCount: questions.length, at });
        }}
      />
    );
  }

  const { deck, settings } = data;
  const last = lastExam(settings, deck.agencyId);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Final exam" back={back} />
      <Panel className="flex flex-col gap-3">
        <p className="text-[15px] text-ink">
          All {deck.items.length} signals and codes, once each, in random order. Type each answer. You find out how you did at the end, like the
          real test.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Small typos are accepted.</li>
          <li>No multiple choice, pictures, or memory hooks.</li>
          <li>Takes about 15–20 minutes. You can stop early and still see your score.</li>
          <li>Answers on items you've learned also count as reviews.</li>
        </ul>
      </Panel>
      <div>
        <span className="label mb-1.5 block">You're given</span>
        <Segmented<ExamDirection>
          value={direction}
          onChange={setDirection}
          options={[
            { value: 'forward', label: 'The number', sub: 'write the meaning' },
            { value: 'reverse', label: 'The meaning', sub: 'write the number' },
            { value: 'mixed', label: 'Either', sub: 'random each time' },
          ]}
        />
        <span className="mt-1.5 block text-xs text-muted">"The number" matches the real test. The others are good extra practice.</span>
      </div>
      {last && (
        <p className="text-sm text-muted">
          Last time: <span className="font-semibold text-ink">{last.total ? pct(last.correct / last.total) : '–'}</span> ({last.correct} of{' '}
          {last.total}), {formatWhen(new Date(last.at))}.
        </p>
      )}
      <Button onClick={() => setQuestions(buildExam(deck, direction))}>Start, {deck.items.length} questions</Button>
    </div>
  );
}

function ExamRun({
  data,
  questions,
  onCancel,
  onFinish,
}: {
  data: AgencyData;
  questions: ExamQuestion[];
  onCancel: () => void;
  onFinish: (answers: ExamAnswer[]) => Promise<void>;
}) {
  const { deck, agency } = data;
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const answers = useRef<ExamAnswer[]>([]);
  const shownAt = useRef(performance.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const q = questions[idx];

  useEffect(() => {
    shownAt.current = performance.now();
    setTyped('');
    inputRef.current?.focus();
  }, [idx]);

  const submit = async (given: string) => {
    if (busy) return;
    setBusy(true);
    const outcome = gradeExamAnswer(q, given);
    const ms = performance.now() - shownAt.current;
    answers.current.push({ ...q, given: given.trim(), outcome });
    // Items not learned yet are scored only, so the exam never adds cards behind the learner's back.
    if (data.cards.has(q.cardId)) {
      await recordAnswer({
        item: q.item,
        direction: q.direction,
        grade: ratingFor({ outcome, format: 'typed', direction: q.direction, ms }),
        outcome,
        format: 'typed',
        mode: 'exam',
        ms,
      });
    }
    if (idx + 1 >= questions.length) await onFinish(answers.current);
    else {
      setIdx(idx + 1);
      setBusy(false);
    }
  };

  const endEarly = () => {
    if (!answers.current.length) return onCancel();
    if (window.confirm(`End the exam now? You'll be scored on the ${answers.current.length} you've answered.`)) {
      setBusy(true);
      void onFinish(answers.current);
    }
  };

  const showKind = hasCrossKindTwin(deck, q.item);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Final exam"
        right={
          <span className="font-mono text-sm text-muted">
            {idx + 1}/{questions.length}
          </span>
        }
      />
      <ProgressBar value={idx / questions.length} neutral />
      <div className="rounded-md border border-line bg-surface px-5 py-8 text-center">
        {q.direction === 'forward' ? (
          <div className="flex flex-col items-center gap-2">
            {showKind && <KindBadge item={q.item} agency={agency} />}
            <span className="font-mono text-7xl font-semibold tracking-tight text-ink">{q.item.number}</span>
            <p className="label mt-1">What does it mean?</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            {showKind && <KindBadge item={q.item} agency={agency} />}
            <p className="text-[26px] leading-tight font-semibold text-ink">{q.item.meaning}</p>
            <p className="label">What's the number?</p>
          </div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim()) void submit(typed);
        }}
        className="flex flex-col gap-2"
      >
        <input
          ref={inputRef}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          disabled={busy}
          placeholder={q.direction === 'forward' ? 'Type the meaning' : 'Type the number'}
          autoCapitalize={q.direction === 'reverse' ? 'characters' : 'none'}
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="next"
          className={`${inputCls} py-4 text-lg ${q.direction === 'reverse' ? 'font-mono' : ''}`}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => void submit('')}>
            Skip
          </Button>
          <Button type="submit" disabled={busy || !typed.trim()}>
            Next
          </Button>
        </div>
      </form>
      <Button variant="ghost" onClick={endEarly} disabled={busy}>
        End exam
      </Button>
    </div>
  );
}

function ExamResults({
  data,
  finished,
  back,
  onAgain,
}: {
  data: AgencyData;
  finished: Finished;
  back: string;
  onAgain: () => void;
}) {
  const { deck, agency } = data;
  const { answers, questionCount, at } = finished;
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const { correct, total } = examScore(answers, accepted);
  const missed = answers.filter((a) => a.outcome === 'wrong');
  const close = answers.filter((a) => a.outcome === 'close');
  const stillMissed = missed.filter((a) => !accepted.has(a.cardId));

  const toggle = (id: string) => {
    const next = new Set(accepted);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setAccepted(next);
    void updateTestResult(deck.agencyId, at, {
      correct: examScore(answers, next).correct,
      missedItemIds: missed.filter((a) => !next.has(a.cardId)).map((a) => a.item.id),
    });
  };

  const name = (a: ExamAnswer) => `${agency.kindLabels[a.item.kind].singular} ${a.item.number}`;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Exam results" />
      <Panel>
        <p className="label">Final exam</p>
        <div className="mt-2 flex items-baseline gap-3">
          <span className="font-mono text-5xl font-semibold text-ink">{pct(total ? correct / total : 0)}</span>
          <span className="text-muted">
            {correct} of {total} right
          </span>
        </div>
        <ProgressBar value={total ? correct / total : 0} className="mt-3" />
        {total < questionCount && (
          <p className="mt-3 text-sm text-muted">
            Stopped after {total} of {questionCount}. The score covers only those.
          </p>
        )}
      </Panel>

      <CategoryBreakdown data={data} results={answers.map((a) => ({ itemId: a.item.id, correct: a.outcome !== 'wrong' || accepted.has(a.cardId) }))} />

      {missed.length > 0 && (
        <Section title="Missed" right={`${stillMissed.length}`}>
          <ul className="divide-y divide-line">
            {missed.map((a) => {
              const ok = accepted.has(a.cardId);
              return (
                <li key={a.cardId} className={`flex items-start gap-3 py-2.5 ${ok ? 'opacity-60' : ''}`}>
                  <div className="min-w-0 flex-1 text-sm">
                    <p>
                      <span className="font-mono font-semibold text-ink">{name(a)}</span> <span className="text-ink">{a.item.meaning}</span>
                    </p>
                    <p className="mt-0.5 text-muted">
                      {a.given ? (
                        <>
                          You wrote: <span className="text-ink">{a.given}</span>
                        </>
                      ) : (
                        'Skipped'
                      )}
                    </p>
                  </div>
                  {a.given && (
                    <button type="button" onClick={() => toggle(a.cardId)} className="shrink-0 py-1 text-xs font-semibold text-accent">
                      {ok ? 'Undo' : 'I was right'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-muted">"I was right" changes this score only; the item still comes back a little sooner in Review.</p>
        </Section>
      )}

      {close.length > 0 && (
        <Section title="Accepted with small differences" right={`${close.length}`}>
          <ul className="divide-y divide-line text-sm">
            {close.map((a) => (
              <li key={a.cardId} className="py-2">
                <span className="font-mono font-semibold text-ink">{name(a)}</span> <span className="text-ink">{a.item.meaning}</span>
                <span className="block text-muted">You wrote: {a.given}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <div className="flex flex-col gap-2">
        {stillMissed.length > 0 && <LinkButton to="/review/misses">Drill the {stillMissed.length} you missed</LinkButton>}
        <Button variant={stillMissed.length ? 'secondary' : 'primary'} onClick={onAgain}>
          Take it again
        </Button>
        <LinkButton to={back} variant="ghost">
          {back === '/' ? 'Back to Home' : 'Back to Review'}
        </LinkButton>
      </div>
    </div>
  );
}
