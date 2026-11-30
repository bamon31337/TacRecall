import { useState } from 'react';
import { unlockAudio } from '../audio/radio';
import { prepareRadio, speechSupported, unlockSpeech } from '../audio/speech';
import type { Direction } from '../data/types';
import { shuffle } from '../srs/questions';
import { dueCards, interleave } from '../srs/queue';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { Button, inputCls, LinkButton, Loading, PageHeader, Panel, Segmented } from '../ui/components';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

const ROUND_SIZE = 15;

type Channel = 'clear' | 'radio';
type DirChoice = Direction | 'mixed';

export function AudioDrill() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <AudioInner data={data} />;
}

function AudioInner({ data }: { data: AgencyData }) {
  const [channel, setChannel] = useState<Channel>(data.settings.sound);
  const [dir, setDir] = useState<DirChoice>('mixed');
  const [queue, setQueue] = useState<string[] | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [busy, setBusy] = useState(false);

  if (!speechSupported()) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Radio ear training" back="/test" />
        <Panel>This browser doesn't support speech. Try Safari or Chrome.</Panel>
      </div>
    );
  }

  const eligible = data.cardList.filter((c) => dir === 'mixed' || c.direction === dir);

  const start = () => {
    // Speech and Web Audio must be unlocked inside a tap on iOS, before any await.
    unlockSpeech();
    unlockAudio();
    setBusy(true);
    void (async () => {
      try {
        if (channel === 'radio') await prepareRadio();
        const now = new Date();
        const due = new Set(dueCards(eligible, now).map((c) => c.id));
        const ordered = [...shuffle(eligible.filter((c) => due.has(c.id))), ...shuffle(eligible.filter((c) => !due.has(c.id)))];
        setSummary(null);
        setQueue(interleave(ordered.slice(0, ROUND_SIZE).map((c) => c.id)));
      } finally {
        setBusy(false);
      }
    })();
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
        <PageHeader title="Radio ear training" back="/test" right={<span className="text-sm text-muted">{channel === 'radio' ? 'Radio' : 'Clear'}</span>} />
        <QuizRunner
          key={queue.join()}
          data={data}
          initialQueue={queue}
          mode="audio"
          audio={{ channel, rate: 1 }}
          onFinish={setSummary}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Radio ear training" back="/test" />
      <p className="text-[15px] text-muted">
        Hear the call and answer. This starts with the sound from Settings. Clear is this phone&apos;s voice. Radio is a dispatcher through a
        handheld speaker, with hiss and a squelch tail. You can use the other sound for this round. Only items you&apos;ve already learned
        are used.
      </p>
      <Panel className="flex flex-col gap-4">
        <div>
          <span className="label mb-1.5 block">How it sounds</span>
          <Segmented
            value={channel}
            onChange={setChannel}
            options={[
              { value: 'clear', label: 'Clear', sub: 'Phone voice' },
              { value: 'radio', label: 'Radio', sub: 'On the air' },
            ]}
          />
        </div>
        <label className="block">
          <span className="label mb-1.5 block">You hear</span>
          <select value={dir} onChange={(e) => setDir(e.target.value as DirChoice)} className={inputCls}>
            <option value="mixed">Both: numbers and meanings</option>
            <option value="forward">The number, you answer the meaning</option>
            <option value="reverse">The meaning, you answer the number</option>
          </select>
        </label>
        <Button onClick={start} disabled={!eligible.length || busy}>
          {busy && channel === 'radio' ? 'Getting the radio voice ready…' : `Start (${Math.min(ROUND_SIZE, eligible.length)} calls)`}
        </Button>
        {!eligible.length && <p className="text-sm text-muted">Learn some items first.</p>}
      </Panel>
      <LinkButton to="/test" variant="ghost">
        Back to Test
      </LinkButton>
    </div>
  );
}
