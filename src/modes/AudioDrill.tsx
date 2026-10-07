import { useState } from 'react';
import { unlockAudio, type StaticLevel } from '../audio/radio';
import { speechSupported, unlockSpeech } from '../audio/speech';
import type { Direction } from '../data/types';
import { shuffle } from '../srs/questions';
import { dueCards, interleave } from '../srs/queue';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { Button, LinkButton, Loading, PageHeader, Panel } from '../ui/components';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

const ROUND_SIZE = 15;

const PROFILES: { id: string; name: string; desc: string; rate: number; staticLevel: StaticLevel }[] = [
  { id: 'recruit', name: 'Recruit', desc: 'Clear voice, normal speed', rate: 1, staticLevel: 'off' },
  { id: 'standard', name: 'Standard', desc: 'Faster, light static', rate: 1.25, staticLevel: 'light' },
  { id: 'fast', name: 'Fast Track', desc: 'Fast, heavy static', rate: 1.5, staticLevel: 'heavy' },
];

type DirChoice = Direction | 'mixed';

export function AudioDrill() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <AudioInner data={data} />;
}

function AudioInner({ data }: { data: AgencyData }) {
  const [profileId, setProfileId] = useState('recruit');
  const [dir, setDir] = useState<DirChoice>('mixed');
  const [queue, setQueue] = useState<string[] | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const profile = PROFILES.find((p) => p.id === profileId)!;

  if (!speechSupported()) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Radio ear training" back="/drills" />
        <Panel>This browser doesn't support speech. Try Safari or Chrome.</Panel>
      </div>
    );
  }

  const eligible = data.cardList.filter((c) => dir === 'mixed' || c.direction === dir);

  const start = () => {
    // Speech and Web Audio must be unlocked inside a tap on iOS.
    unlockSpeech();
    unlockAudio();
    const now = new Date();
    const due = new Set(dueCards(eligible, now).map((c) => c.id));
    const ordered = [...shuffle(eligible.filter((c) => due.has(c.id))), ...shuffle(eligible.filter((c) => !due.has(c.id)))];
    setSummary(null);
    setQueue(interleave(ordered.slice(0, ROUND_SIZE).map((c) => c.id)));
  };

  if (summary) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Radio ear training" />
        <SessionDone data={data} summary={summary} title="Radio round complete">
          <Button onClick={start}>Another round</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setSummary(null);
              setQueue(null);
            }}
          >
            Change settings
          </Button>
        </SessionDone>
      </div>
    );
  }

  if (queue) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Radio ear training" back="/drills" right={<span className="text-sm text-slate-400">{profile.name}</span>} />
        <QuizRunner
          key={queue.join()}
          data={data}
          initialQueue={queue}
          mode="audio"
          audio={{ staticLevel: profile.staticLevel, rate: profile.rate }}
          onFinish={setSummary}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Radio ear training" back="/drills" />
      <p className="text-sm text-slate-400">
        Hear it the way it comes over the radio. Turn your volume up. Only items you've already learned are used.
      </p>
      <Panel className="flex flex-col gap-4">
        <div>
          <span className="mb-1 block text-sm font-medium text-slate-200">Radio conditions</span>
          <div className="grid grid-cols-3 gap-2">
            {PROFILES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProfileId(p.id)}
                className={`rounded-xl border px-2 py-3 text-sm ${
                  profileId === p.id ? 'border-amber-400 bg-amber-400/10 text-amber-200' : 'border-slate-700 bg-slate-800 text-slate-300'
                }`}
              >
                <span className="block font-semibold">{p.name}</span>
                <span className="text-xs">{p.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-200">You hear</span>
          <select
            value={dir}
            onChange={(e) => setDir(e.target.value as DirChoice)}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-white"
          >
            <option value="mixed">Both: numbers and meanings</option>
            <option value="forward">The number, you answer the meaning</option>
            <option value="reverse">The meaning, you answer the number</option>
          </select>
        </label>
        <Button onClick={start} disabled={!eligible.length}>
          Start ({Math.min(ROUND_SIZE, eligible.length)} calls)
        </Button>
        {!eligible.length && <p className="text-sm text-slate-400">Learn some items first.</p>}
      </Panel>
      <LinkButton to="/drills" variant="ghost">
        Back to drills
      </LinkButton>
    </div>
  );
}
