import { useEffect, useRef, useState } from 'react';
import { State } from 'ts-fsrs';
import { cardId, DIRECTIONS } from '../data/types';
import { interleave } from '../srs/queue';
import { itemCards, itemRecall, speedDrillUnlocked } from '../srs/stats';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { loadSettings, updateSettings } from '../state/settings';
import { Button, LinkButton, Loading, PageHeader, Panel, pct, ProgressBar } from '../ui/components';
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

interface Run {
  categoryIds: string[];
  key: string;
  profile: ProfileId;
  queue: string[];
}

function SpeedInner({ data }: { data: AgencyData }) {
  const { deck, cards, settings } = data;
  const now = new Date();
  const unlocked = deck.categories.filter((c) => speedDrillUnlocked(deck, c.id, cards, now));
  const [selected, setSelected] = useState<string>('all');
  const [profile, setProfile] = useState<ProfileId>('recruit');
  const [run, setRun] = useState<Run | null>(null);
  const [result, setResult] = useState<{ score: number; best: number; isBest: boolean } | null>(null);

  const start = () => {
    const categoryIds = selected === 'all' ? unlocked.map((c) => c.id) : [selected];
    const ids = deck.items.filter((i) => categoryIds.includes(i.categoryId)).flatMap((i) => DIRECTIONS.map((d) => cardId(i.id, d)));
    const queue = Array.from({ length: 6 }, () => interleave(ids)).flat();
    setResult(null);
    setRun({ categoryIds, key: `${deck.agencyId}:${selected}:${profile}`, profile, queue });
  };

  if (run) {
    return (
      <SpeedRound
        data={data}
        run={run}
        onDone={async (score) => {
          const bests = (await loadSettings()).speedBests;
          const prev = bests[run.key] ?? 0;
          if (score > prev) await updateSettings({ speedBests: { ...bests, [run.key]: score } });
          setResult({ score, best: Math.max(prev, score), isBest: score > prev && score > 0 });
          setRun(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Speed drill" back="/drills" />
      {result && (
        <Panel className="text-center">
          <p className="text-4xl" aria-hidden>
            {result.isBest ? '🏆' : '⏱️'}
          </p>
          <p className="mt-2 text-2xl font-bold text-white">{result.score} correct</p>
          <p className="text-slate-400">{result.isBest ? 'New personal best!' : `Best: ${result.best}`}</p>
        </Panel>
      )}

      {unlocked.length === 0 ? (
        <Panel>
          <p className="font-semibold text-white">No categories unlocked yet</p>
          <p className="mt-1 text-sm text-slate-400">
            A category unlocks when all of its items have graduated from learning and your predicted recall is at least 85%. Speed only
            helps once answers are accurate.
          </p>
        </Panel>
      ) : (
        <Panel className="flex flex-col gap-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-200">Category</span>
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-white"
            >
              <option value="all">All unlocked ({unlocked.length})</option>
              {unlocked.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="mb-1 block text-sm font-medium text-slate-200">Pace</span>
            <div className="grid grid-cols-3 gap-2">
              {PROFILES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProfile(p.id)}
                  className={`rounded-xl border px-2 py-3 text-sm ${
                    profile === p.id ? 'border-amber-400 bg-amber-400/10 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-300'
                  }`}
                >
                  <span className="block font-semibold">{p.name}</span>
                  <span className="text-xs">{p.perQuestionMs / 1000}s each</span>
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Best: {settings.speedBests[`${deck.agencyId}:${selected}:${profile}`] ?? 0}. 60 seconds, {MAX_STRIKES} strikes.
          </p>
          <Button onClick={start}>Start</Button>
        </Panel>
      )}

      <Panel>
        <h2 className="mb-3 font-semibold text-white">Unlock progress</h2>
        <ul className="flex flex-col gap-3">
          {deck.categories.map((c) => {
            const items = deck.items.filter((i) => i.categoryId === c.id);
            const graduated = items.filter((i) => itemCards(i, cards).every((x) => x && x.fsrs.state === State.Review)).length;
            const recall = items.reduce((s, i) => s + itemRecall(i, cards, now), 0) / items.length;
            const open = unlocked.some((u) => u.id === c.id);
            return (
              <li key={c.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-300">
                    {open ? '🔓' : '🔒'} {c.name}
                  </span>
                  <span className="text-slate-400">
                    {graduated}/{items.length} · {pct(recall)}
                  </span>
                </div>
                <ProgressBar value={recall} />
              </li>
            );
          })}
        </ul>
      </Panel>
      <LinkButton to="/drills" variant="ghost">
        Back to drills
      </LinkButton>
    </div>
  );
}

function SpeedRound({ data, run, onDone }: { data: AgencyData; run: Run; onDone: (score: number) => void }) {
  const profile = PROFILES.find((p) => p.id === run.profile)!;
  const [left, setLeft] = useState(ROUND_MS);
  const [score, setScore] = useState(0);
  const [strikes, setStrikes] = useState(0);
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
    const t = setTimeout(() => onDoneRef.current(scoreRef.current), 1200);
    return () => clearTimeout(t);
  }, [finished]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-3xl font-bold tabular-nums text-white">{Math.ceil(left / 1000)}s</span>
        <span className="text-xl font-semibold text-emerald-300">{score} ✓</span>
        <span className="text-xl" aria-label={`${strikes} strikes`}>
          {Array.from({ length: MAX_STRIKES }, (_, i) => (i < strikes ? '❌' : '⚪')).join(' ')}
        </span>
      </div>
      <ProgressBar value={left / ROUND_MS} />
      {countdown > 0 ? (
        <div className="py-16 text-center text-7xl font-bold text-amber-300">{countdown}</div>
      ) : finished ? (
        <div className="py-16 text-center text-2xl font-bold text-white">{strikes >= MAX_STRIKES ? 'Three strikes!' : "Time's up!"}</div>
      ) : (
        <QuizRunner
          data={data}
          initialQueue={run.queue}
          mode="speed"
          forceFormat="choice"
          requeueLearning={false}
          questionTimeMs={profile.perQuestionMs}
          stopped={stopped}
          onAnswer={(e) => (e.correct ? setScore((s) => s + 1) : setStrikes((s) => s + 1))}
          onFinish={() => onDoneRef.current(scoreRef.current)}
        />
      )}
    </div>
  );
}
