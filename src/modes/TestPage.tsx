import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { unlockAudio } from '../audio/radio';
import { speechSupported, unlockSpeech } from '../audio/speech';
import { parseCardId } from '../data/types';
import {
  buildTestQueue,
  decodeSpec,
  describeScope,
  describeTest,
  encodeSpec,
  inferScope,
  TEST_PRESETS,
  itemsInScope,
  sanitizeSpec,
  type ScopePreset,
  type TestDirection,
  type TestSpec,
  type TestType,
} from '../srs/practice';
import { introducedItemIds } from '../srs/queue';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { addTestResult, lastExam, updateSettings, type SavedTest } from '../state/settings';
import { Button, formatWhen, inputCls, LinkButton, Loading, PageHeader, Panel, pct, Section, Segmented, Switch } from '../ui/components';
import { ChevronRightIcon } from '../ui/icons';
import { MatchRound } from './MatchRound';
import { QuizRunner, type SessionSummary } from './QuizRunner';
import { SessionDone } from './SessionDone';

const TYPE_LABEL: Record<TestType, string> = {
  auto: 'Mixed',
  choice: 'Multiple choice',
  typed: 'Typing',
  match: 'Matching',
  audio: 'Audio',
};

const TYPE_SHORT: Record<TestType, string> = {
  auto: 'Mixed',
  choice: 'Choice',
  typed: 'Typing',
  match: 'Match',
  audio: 'Audio',
};

const TYPE_HINT: Record<TestType, string> = {
  auto: 'Multiple choice for newer items, typing once you know them.',
  choice: 'Pick the answer from four options.',
  typed: 'Type every answer from memory. Small typos count as close.',
  match: 'Boards of five numbers and five meanings to pair up.',
  audio: 'Each question is read aloud and hidden until you answer.',
};

const DEFAULT_SPEC: TestSpec = { categoryIds: [], direction: 'mixed', type: 'auto', length: 25, includeUnlearned: true };

export function TestHubPage() {
  const [params] = useSearchParams();
  const data = useAgencyData();
  if (params.has('dir')) return <Navigate to={{ pathname: '/test/run', search: params.toString() }} replace />;
  if (!data) return <Loading />;
  return <TestHub data={data} />;
}

function TestHub({ data }: { data: AgencyData }) {
  const { deck, settings } = data;
  const now = new Date();
  const history = settings.testHistory.filter((t) => t.agencyId === deck.agencyId).slice(0, 5);
  const exam = lastExam(settings, deck.agencyId);
  const examMisses = exam?.missedItemIds?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <PageHeader title="Test" />
        <p className="text-[15px] text-muted">
          You pick the set and get a score.{' '}
          <Link to="/review" className="font-semibold text-ink underline decoration-line underline-offset-2">
            Review
          </Link>{' '}
          decides what is due; this page does not. The short tests show the answer after each question. The final exam waits until the end.
        </p>
      </div>

      <Section title="Sit a test">
        <div className="flex flex-col gap-2">
          {TEST_PRESETS.map((p) => (
            <TestCard key={p.id} to={`/test/run?${encodeSpec(p.spec)}`} title={p.title} body={p.body} />
          ))}
          {settings.savedTests.map((t) => {
            const spec = sanitizeSpec(deck, t.spec);
            if (!spec) return null;
            return <TestCard key={t.id} to={`/test/run?${encodeSpec(spec)}`} title={t.name} body={describeTest(deck, data.agency, spec)} />;
          })}
          <TestCard to="/test/new" title="Custom test" body="Choose the scope, direction, question type, and length. Save a setup to start it again from here." />
          <TestCard
            to="/exam"
            title="Final exam"
            body={`All ${deck.items.length}, typed, in random order. You don't see any answers until the score at the end.`}
            stat={exam && exam.total ? pct(exam.correct / exam.total) : undefined}
            statLabel="last score"
          />
          {examMisses > 0 && exam && (
            <TestCard
              to="/test/misses"
              title="Exam misses"
              body={`The ${examMisses} you got wrong on your last final exam (${formatWhen(new Date(exam.at), now)}), asked both ways.`}
            />
          )}
          <p className="mt-1 text-xs text-muted">
            Answers on items you&apos;ve learned also count as reviews. Items you haven&apos;t learned yet are scored but not added to your
            schedule. Pictures and memory hooks follow{' '}
            <Link to="/settings" className="font-semibold text-ink underline decoration-line underline-offset-2">
              Settings
            </Link>
            .
          </p>
        </div>
      </Section>

      {history.length > 0 && (
        <Section title="Recent scores">
          <ul className="divide-y divide-line text-sm">
            {history.map((t) => (
              <li key={t.at} className="flex items-baseline gap-3 py-2">
                <span className="w-20 shrink-0 text-muted">{formatWhen(new Date(t.at), now)}</span>
                <span className={`min-w-0 flex-1 truncate ${t.kind === 'exam' ? 'font-semibold text-ink' : 'text-ink'}`}>{t.label}</span>
                <span className="font-mono text-ink">{t.total ? pct(t.correct / t.total) : '–'}</span>
                <span className="w-14 text-right font-mono text-xs text-muted">
                  {t.correct}/{t.total}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="On a clock, or over the radio">
        <p className="mb-2 text-sm text-muted">
          Same items, worse conditions. A miss still counts as a review. Speed warns you when the set is not solid yet.
        </p>
        <div className="flex flex-col gap-2">
          <TestCard
            to="/test/audio"
            title="Radio ear training"
            body="Hear the call and answer. Clear is this phone's voice. Radio is a dispatcher through a handheld speaker. Female or male is in Settings."
          />
          <TestCard
            to="/test/speed"
            title="Speed drill"
            body="60 seconds, three strikes, multiple choice. Always open. If the set isn't solid yet, the page warns you — a miss still counts as a review."
          />
        </div>
      </Section>
    </div>
  );
}

function TestCard({
  to,
  title,
  body,
  stat,
  statLabel,
}: {
  to: string;
  title: string;
  body: string;
  stat?: string;
  statLabel?: string;
}) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-md border border-line bg-surface p-4 transition hover:border-muted active:translate-y-px">
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold text-ink">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{body}</span>
      </span>
      {stat ? (
        <span className="shrink-0 text-right">
          <span className="block font-mono text-xl leading-none font-semibold text-ink">{stat}</span>
          <span className="text-[11px] text-muted">{statLabel}</span>
        </span>
      ) : (
        <ChevronRightIcon size={16} className="shrink-0 text-faint" />
      )}
    </Link>
  );
}

export function TestBuilderPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Custom test" back="/test" />
      <TestBuilder data={data} />
    </div>
  );
}

export function TestBuilder({ data }: { data: AgencyData }) {
  const { deck, agency, cardList, settings } = data;
  const navigate = useNavigate();
  const introduced = introducedItemIds(cardList);
  const restored = sanitizeSpec(deck, settings.lastTestSpec) ?? { ...DEFAULT_SPEC, includeUnlearned: introduced.size === 0 };
  const restoredScope = inferScope(deck, restored.categoryIds);
  const [preset, setPreset] = useState<ScopePreset>(restoredScope.preset);
  const [picked, setPicked] = useState<string[]>(restoredScope.picked);
  const [spec, setSpec] = useState<TestSpec>(restored);
  const [name, setName] = useState('');
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const categoryIds =
    preset === 'all' ? [] : preset === 'pick' ? picked : deck.categories.filter((c) => c.kind === preset).map((c) => c.id);
  const full: TestSpec = { ...spec, categoryIds };
  const available = itemsInScope(deck, full, introduced).length;
  const perItem = spec.direction === 'both' && spec.type !== 'match' ? 2 : 1;
  const questions = spec.length ? Math.min(spec.length, available * perItem) : available * perItem;
  const set = (patch: Partial<TestSpec>) => setSpec((s) => ({ ...s, ...patch }));
  const noScope = preset === 'pick' && !picked.length;
  const saved = settings.savedTests.flatMap((t) => {
    const spec = sanitizeSpec(deck, t.spec);
    return spec ? [{ ...t, spec }] : [];
  });

  const loadSaved = (t: SavedTest) => {
    const scope = inferScope(deck, t.spec.categoryIds);
    setPreset(scope.preset);
    setPicked(scope.picked);
    setSpec(t.spec);
    setName(t.name);
    setSavedNote(null);
  };

  const saveSetup = () => {
    const trimmed = name.trim();
    if (!trimmed || noScope) return;
    const existing = settings.savedTests.find((t) => t.name.trim().toLowerCase() === trimmed.toLowerCase());
    const next: SavedTest = { id: existing?.id ?? crypto.randomUUID(), name: trimmed, spec: full };
    const rest = settings.savedTests.filter((t) => t.id !== next.id);
    void updateSettings({ savedTests: [next, ...rest].slice(0, 12), lastTestSpec: full });
    setSavedNote(`Saved “${trimmed}”. It shows up on Test.`);
  };

  const start = (spec: TestSpec) => {
    void updateSettings({ lastTestSpec: spec });
    navigate(`/test/run?${encodeSpec(spec)}`);
  };

  return (
    <div className="flex flex-col gap-6">
      {saved.length > 0 && (
        <Section title="Saved setups">
          <ul className="flex flex-col gap-2">
            {saved.map((t) => (
              <li key={t.id} className="rounded-md border border-line bg-surface px-4 py-3">
                <p className="font-semibold text-ink">{t.name}</p>
                <p className="mt-0.5 text-sm text-muted">{describeTest(deck, agency, t.spec)}</p>
                <div className="mt-2 flex items-center gap-4 text-sm font-semibold">
                  <button type="button" className="text-accent" onClick={() => loadSaved(t)}>
                    Edit
                  </button>
                  <button type="button" className="text-ink" onClick={() => start(t.spec)}>
                    Start
                  </button>
                  <button
                    type="button"
                    className="ml-auto text-muted"
                    onClick={() => void updateSettings({ savedTests: settings.savedTests.filter((s) => s.id !== t.id) })}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    <Panel className="flex flex-col gap-5">
      <Field label="What to cover">
        <Segmented
          value={preset}
          onChange={setPreset}
          options={[
            { value: 'all', label: 'All' },
            { value: 'signal', label: agency.kindLabels.signal.plural },
            { value: 'code', label: agency.kindLabels.code.plural },
            { value: 'pick', label: 'Pick' },
          ]}
        />
        {preset === 'pick' && (
          <ul className="mt-2 divide-y divide-line rounded-md border border-line">
            {deck.categories.map((c) => (
              <li key={c.id}>
                <label className="flex items-center gap-3 px-3 py-2.5 text-[15px]">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[var(--ink)]"
                    checked={picked.includes(c.id)}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, c.id] : picked.filter((id) => id !== c.id))}
                  />
                  <span className="flex-1 text-ink">{c.name}</span>
                  <span className="label">{agency.kindLabels[c.kind].singular}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </Field>

      <Field
        label="You're given"
        hint={spec.type === 'match' ? 'Matching shows numbers and meanings side by side, so this doesn\u2019t apply.' : undefined}
      >
        <Segmented<TestDirection>
          value={spec.direction}
          onChange={(direction) => set({ direction })}
          cols={2}
          options={[
            { value: 'mixed', label: 'Either', sub: 'random each time' },
            { value: 'both', label: 'Both ways', sub: 'each item twice' },
            { value: 'forward', label: 'The number', sub: 'answer the meaning' },
            { value: 'reverse', label: 'The meaning', sub: 'answer the number' },
          ]}
        />
      </Field>

      <Field label="Question type" hint={TYPE_HINT[spec.type]}>
        <Segmented<TestType>
          value={spec.type}
          onChange={(type) => set({ type })}
          options={(['auto', 'choice', 'typed', 'match', ...(speechSupported() ? (['audio'] as const) : [])] as TestType[]).map((t) => ({
            value: t,
            label: TYPE_SHORT[t],
          }))}
        />
      </Field>

      <Field label="Length">
        <Segmented
          value={spec.length}
          onChange={(length) => set({ length })}
          options={[
            { value: 10, label: '10' },
            { value: 25, label: '25' },
            { value: 50, label: '50' },
            { value: 0, label: 'All' },
          ]}
        />
      </Field>

      <Switch
        label="Include items I haven't learned"
        hint="They count toward your score but aren't added to your reviews."
        checked={spec.includeUnlearned}
        onChange={(includeUnlearned) => set({ includeUnlearned })}
      />

      <Field label="Save this setup" hint="Optional. A saved setup shows on Test so you can start it in one tap.">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Weeknight codes"
          maxLength={40}
          className={inputCls}
        />
      </Field>
      {savedNote && <p className="text-sm text-muted">{savedNote}</p>}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" disabled={!name.trim() || noScope} onClick={saveSetup}>
          Save
        </Button>
        <Button disabled={!questions || noScope} onClick={() => start(full)}>
          {questions ? `Start, ${questions}` : noScope ? 'Pick a category' : 'Nothing to test'}
        </Button>
      </div>
    </Panel>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </div>
  );
}

export function TestRunPage() {
  const data = useAgencyData();
  const [params] = useSearchParams();
  const [round, setRound] = useState(0);
  if (!data) return <Loading />;
  const spec = decodeSpec(params, data.deck);
  return <TestRun key={`${params}-${round}`} data={data} spec={spec} onAgain={() => setRound((r) => r + 1)} />;
}

function TestRun({ data, spec, onAgain }: { data: AgencyData; spec: TestSpec; onAgain: () => void }) {
  const { deck, agency } = data;
  const [queue] = useState(() => buildTestQueue(deck, spec, introducedItemIds(data.cardList)));
  const [audioReady, setAudioReady] = useState(spec.type !== 'audio');
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const label = `${describeScope(deck, agency, spec.categoryIds)} · ${TYPE_LABEL[spec.type]}`;
  const learned = introducedItemIds(data.cardList);
  const unlearnedCount = new Set(queue.map((id) => parseCardId(id).itemId).filter((id) => !learned.has(id))).size;

  const finish = (s: SessionSummary) => {
    setSummary(s);
    void addTestResult({ agencyId: deck.agencyId, at: new Date().toISOString(), label, correct: s.correct, total: s.answered });
  };

  if (summary) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Test results" />
        <SessionDone
          data={data}
          summary={summary}
          title={label}
          breakdown
          note={
            unlearnedCount
              ? `${unlearnedCount} item${unlearnedCount === 1 ? '' : 's'} you hadn't learned yet ${unlearnedCount === 1 ? 'was' : 'were'} scored but not added to your reviews.`
              : undefined
          }
        >
          <Button onClick={onAgain}>Take it again</Button>
          <LinkButton to="/test/new" variant="secondary">
            Change the test
          </LinkButton>
          <LinkButton to="/test" variant="ghost">
            Back to Test
          </LinkButton>
        </SessionDone>
      </div>
    );
  }

  if (!queue.length) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Test" back="/test" />
        <Panel>
          <p className="text-ink">There's nothing to test with these options. Learn some items first, or include ones you haven't learned.</p>
        </Panel>
        <LinkButton to="/test/new">Change the test</LinkButton>
      </div>
    );
  }

  if (!audioReady) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Audio test" back="/test" />
        <Panel>
          <p className="text-ink">Each question is read aloud and hidden until you answer. Turn your volume up.</p>
        </Panel>
        <Button
          onClick={() => {
            // Speech and Web Audio must be unlocked inside a tap on iOS.
            unlockSpeech();
            unlockAudio();
            setAudioReady(true);
          }}
        >
          Start, {queue.length} questions
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Test" back="/test" right={<span className="text-xs text-muted">{label}</span>} />
      {spec.type === 'match' ? (
        <MatchRound
          data={data}
          items={queue.map((id) => deck.itemsById.get(parseCardId(id).itemId)!)}
          mode="test"
          recordUnlearned={false}
          onFinish={finish}
        />
      ) : (
        <QuizRunner
          data={data}
          initialQueue={queue}
          mode="test"
          forceFormat={spec.type === 'choice' || spec.type === 'audio' ? 'choice' : spec.type === 'typed' ? 'typed' : undefined}
          audio={spec.type === 'audio' ? { channel: 'clear', rate: 1 } : undefined}
          requeueLearning={false}
          recordUnlearned={false}
          onFinish={finish}
        />
      )}
    </div>
  );
}
