import { useEffect, useRef, useState } from 'react';
import type { Deck } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { interleave, introducedItemIds } from '../srs/queue';
import { isSolid, itemRecall, masteryLevel, speedDrillReady } from '../srs/stats';
import type { CardRecord } from '../srs/types';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { loadSettings, updateSettings } from '../state/settings';
import { Button, inputCls, LinkButton, Loading, PageHeader, Panel, pct, ProgressBar, Section, Segmented } from '../ui/components';
import { CheckIcon, CrossIcon } from '../ui/icons';
import { QuizRunner } from './QuizRunner';

const ROUND_MS = 60_000;
const MAX_STRIKES = 3;

const PROFILES = [
  { id: 'recruit', name: 'Recruit', perQuestionMs: 6000 },
  { id: 'standard', name: 'Standard', perQuestionMs: 4000 },
  { id: 'fast', name: 'Fast Track', perQuestionMs: 2500 },
] as const;
type ProfileId = (typeof PROFILES)[number]['id'];

export function SpeedDrill() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <SpeedInner data={data} />;
}

interface RoundEnd {
  reason: 'time' | 'strikes' | 'done';
  missed: string[];
}

interface Run {
  categoryIds: string[];
  key: string;
  profile: ProfileId;
  queue: string[];
}

/** Started categories in this selection are all solid, with high predicted recall. */
function selectionReady(deck: Deck, cards: Map<string, CardRecord>, now: Date, selected: string, introduced: Set<string>): boolean {
  const categories = deck.categories.filter(
    (c) => (selected === 'all' || c.id === selected) && deck.items.some((i) => i.categoryId === c.id && introduced.has(i.id)),
  );
  return categories.length > 0 && categories.every((c) => speedDrillReady(deck, c.id, cards, now));
}

function SpeedInner({ data }: { data: AgencyData }) {
  const { deck, cards, cardList, settings } = data;
  const now = new Date();
  const introduced = introducedItemIds(cardList);
  const [selected, setSelected] = useState<string>('all');
  const [profile, setProfile] = useState<ProfileId>('recruit');
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<({ score: number; best: number; isBest: boolean } & RoundEnd) | null>(null);

  const startedItems = deck.items.filter((i) => introduced.has(i.id) && (selected === 'all' || i.categoryId === selected));
  const warn = startedItems.length > 0 && !selectionReady(deck, cards, now, selected, introduced);

  const start = () => {
    if (!startedItems.length) return;
    const categoryIds = [...new Set(startedItems.map((i) => i.categoryId))];
    const ids = startedItems.flatMap((i) => DIRECTIONS.map((d) => cardId(i.id, d)));
    const queue = Array.from({ length: 6 }, () => interleave(ids)).flat();
    setResult(null);
    setRun({ categoryIds, key: `${deck.agencyId}:${selected}:${profile}`, profile, queue });
  };

  if (run) {
    return (
      <SpeedRound
        data={data}
        run={run}
        onDone={async (score, end) => {
          const bests = (await loadSettings()).speedBests;
          const prev = bests[run.key] ?? 0;
          if (score > prev) await updateSettings({ speedBests: { ...bests, [run.key]: score } });
          setResult({ score, best: Math.max(prev, score), isBest: score > prev && score > 0, ...end });
          setRun(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Speed drill" back="/test" />
      {result && (
        <Panel className="flex flex-col gap-3">
          <div>
            <p className="label">{result.isBest ? 'New personal best' : 'Round over'}</p>
            <p className="mt-1 flex items-baseline gap-3">
              <span className="font-mono text-5xl font-semibold text-ink">{result.score}</span>
              <span className="text-muted">correct{result.isBest ? '' : `, best ${result.best}`}</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              {result.reason === 'strikes'
                ? `Ended on ${MAX_STRIKES} strikes.`
                : result.reason === 'time'
                  ? 'Time ran out.'
                  : 'You went through every question in the round.'}
            </p>
          </div>
          {result.missed.length > 0 && (
            <div>
              <p className="label mb-1">Missed or too slow</p>
              <ul className="divide-y divide-line text-sm">
                {result.missed.map((id) => {
                  const item = deck.itemsById.get(id)!;
                  return (
                    <li key={id} className="flex gap-3 py-1.5">
                      <span className="w-24 shrink-0 font-mono font-semibold text-ink">
                        {data.agency.kindLabels[item.kind].singular} {item.number}
                      </span>
                      <span className="text-muted">{item.meaning}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Panel>
      )}

      <Panel className="flex flex-col gap-4">
        <label className="block">
          <span className="label mb-1.5 block">Category</span>
          <select value={selected} onChange={(e) => setSelected(e.target.value)} className={inputCls}>
            <option value="all">All started</option>
            {deck.categories.filter((c) => deck.items.some((i) => i.categoryId === c.id && introduced.has(i.id))).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className="label mb-1.5 block">Pace</span>
          <Segmented
            value={profile}
            onChange={setProfile}
            options={PROFILES.map((p) => ({ value: p.id, label: p.name, sub: `${p.perQuestionMs / 1000}s each` }))}
          />
        </div>
        <p className="text-xs text-muted">
          Best: {settings.speedBests[`${deck.agencyId}:${selected}:${profile}`] ?? 0}. 60 seconds, {MAX_STRIKES} strikes. Only items you&apos;ve
          already learned.
        </p>
        {startedItems.length === 0 ? (
          <p className="text-sm text-ink">
            {selected === 'all'
              ? 'Learn a set first. This round only uses items you have already met, so it does not skip the first lesson.'
              : 'Nothing in this category is learned yet. Learn it first, then come back.'}
          </p>
        ) : (
          warn && (
            <p className="text-sm text-warn">
              This set isn&apos;t solid yet. You can still start. A miss or a timeout counts as a review, so those cards can come back sooner.
            </p>
          )
        )}
        <Button onClick={start} disabled={!startedItems.length}>
          Start
        </Button>
      </Panel>

      <Section title="How solid">
        <p className="mb-3 text-xs text-muted">
          Per category: items remembered both ways, out of the total, then the chance you&apos;d get one right if asked now. Speed is
          most useful once the bar is green.
        </p>
        <ul className="flex flex-col gap-3">
          {deck.categories.map((c) => {
            const items = deck.items.filter((i) => i.categoryId === c.id);
            const started = items.filter((i) => introduced.has(i.id)).length;
            const solid = items.filter((i) => isSolid(masteryLevel(i, cards))).length;
            const recall = items.reduce((s, i) => s + itemRecall(i, cards, now), 0) / items.length;
            return (
              <li key={c.id}>
                <div className="mb-1 flex justify-between gap-2 text-sm">
                  <span className={started ? 'text-ink' : 'text-muted'}>{c.name}</span>
                  <span className="shrink-0 font-mono text-xs text-muted">
                    {started === 0 ? 'not started' : `${solid}/${items.length} · ${pct(recall)}`}
                  </span>
                </div>
                {started > 0 && <ProgressBar value={recall} />}
              </li>
            );
          })}
        </ul>
      </Section>
      <LinkButton to="/test" variant="ghost">
        Back to Test
      </LinkButton>
    </div>
  );
}

function SpeedRound({ data, run, onDone }: { data: AgencyData; run: Run; onDone: (score: number, end: RoundEnd) => void }) {
  const profile = PROFILES.find((p) => p.id === run.profile)!;
  const [left, setLeft] = useState(ROUND_MS);
  const [score, setScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const missedRef = useRef<string[]>([]);
  const [countdown, setCountdown] = useState(3);
  const finished = countdown <= 0 && (left <= 0 || strikes >= MAX_STRIKES);
  const stopped = countdown > 0 || finished;
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 800);
    return () => clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (countdown > 0 || finished) return;
    const started = performance.now();
    const t = setInterval(() => setLeft(Math.max(0, ROUND_MS - (performance.now() - started))), 200);
    return () => clearInterval(t);
  }, [countdown, finished]);

  useEffect(() => {
    if (!finished) return;
    const reason = strikes >= MAX_STRIKES ? 'strikes' : 'time';
    const t = setTimeout(() => onDoneRef.current(scoreRef.current, { reason, missed: missedRef.current }), 1200);
    return () => clearTimeout(t);
  }, [finished]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-3xl font-semibold text-ink">{Math.ceil(left / 1000)}s</span>
        <span className="flex items-center gap-1 font-mono text-xl font-semibold text-good">
          {score} <CheckIcon size={18} />
        </span>
        <span className="flex gap-1" aria-label={`${strikes} of ${MAX_STRIKES} strikes`}>
          {Array.from({ length: MAX_STRIKES }, (_, i) => (
            <span
              key={i}
              className={`flex h-6 w-6 items-center justify-center rounded-full border ${i < strikes ? 'border-bad bg-bad text-surface' : 'border-line text-transparent'}`}
            >
              <CrossIcon size={14} />
            </span>
          ))}
        </span>
      </div>
      <ProgressBar value={left / ROUND_MS} />
      {countdown > 0 ? (
        <div className="py-16 text-center font-mono text-7xl font-semibold text-accent">{countdown}</div>
      ) : finished ? (
        <div className="py-16 text-center text-2xl font-bold text-ink">{strikes >= MAX_STRIKES ? 'Three strikes' : "Time's up"}</div>
      ) : (
        <QuizRunner
          data={data}
          initialQueue={run.queue}
          mode="speed"
          forceFormat="choice"
          requeueLearning={false}
          questionTimeMs={profile.perQuestionMs}
          recordUnlearned={false}
          stopped={stopped}
          onAnswer={(e) => {
            if (e.correct) setScore((s) => s + 1);
            else {
              setStrikes((s) => s + 1);
              if (!missedRef.current.includes(e.itemId)) missedRef.current.push(e.itemId);
            }
          }}
          onFinish={() => onDoneRef.current(scoreRef.current, { reason: 'done', missed: missedRef.current })}
        />
      )}
    </div>
  );
}
