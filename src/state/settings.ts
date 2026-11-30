import { DEFAULT_AGENCY_ID } from '../agencies/registry';
import type { TestSpec } from '../srs/practice';
import type { Outcome } from '../srs/types';
import { db, type TacRecallDB } from './db';

export type AnswerPreference = 'auto' | 'choice' | 'typed';
export type ThemePreference = 'system' | 'light' | 'dark';
/** Female or male. Clear speech uses the phone's voice. Radio uses a matching dispatcher voice. */
export type Speaker = 'female' | 'male';
/** Clear is this phone's voice. Radio is a dispatcher through a handheld speaker. */
export type Sound = 'clear' | 'radio';

/** A named custom-test setup the learner can start again. */
export interface SavedTest {
  id: string;
  name: string;
  spec: TestSpec;
}

/** hint: a "show hook" button during questions (using it caps the rating at Hard). after: shown with the answer. off: hidden. */
export type HookDisplay = 'hint' | 'after' | 'off';

export interface TestResult {
  agencyId: string;
  at: string;
  /** Short description of what was tested, for example "All items" or "Codes". */
  label: string;
  correct: number;
  total: number;
  /** Set for final exams. */
  kind?: 'exam';
  /** Items answered wrong, so they can be drilled afterwards. */
  missedItemIds?: string[];
}

/** A final exam that was started and not finished, saved after every answer so it can be resumed. */
export interface ExamInProgress {
  agencyId: string;
  /** `cardId` of every question, in the order asked. */
  cardIds: string[];
  answers: { cardId: string; given: string; outcome: Outcome }[];
  startedAt: string;
}

export function lastExam(settings: Settings, agencyId: string): TestResult | undefined {
  return settings.testHistory.find((t) => t.agencyId === agencyId && t.kind === 'exam');
}

export interface Settings {
  activeAgencyId: string;
  /** `YYYY-MM-DD`, or null when unknown. */
  examDate: string | null;
  newItemsPerDay: number;
  answerMode: AnswerPreference;
  speakPrompts: boolean;
  /** What Hear it, read-aloud questions, and audio tests use. */
  sound: Sound;
  speechRate: number;
  speaker: Speaker;
  showImages: boolean;
  hookDisplay: HookDisplay;
  theme: ThemePreference;
  /** Last custom-test setup, so the builder reopens where they left it. */
  lastTestSpec: TestSpec | null;
  savedTests: SavedTest[];
  installHintDismissed: boolean;
  lessonsSeen: string[];
  /** Best speed-drill scores keyed by `${agencyId}:${categoryKey}:${profile}`. */
  speedBests: Record<string, number>;
  /** Most recent practice tests, newest first. */
  testHistory: TestResult[];
  examInProgress: ExamInProgress | null;
}

export const DEFAULT_SETTINGS: Settings = {
  activeAgencyId: DEFAULT_AGENCY_ID,
  examDate: null,
  newItemsPerDay: 10,
  answerMode: 'auto',
  speakPrompts: false,
  sound: 'clear',
  speechRate: 1,
  speaker: 'female',
  showImages: true,
  hookDisplay: 'after',
  theme: 'system',
  lastTestSpec: null,
  savedTests: [],
  installHintDismissed: false,
  lessonsSeen: [],
  speedBests: {},
  testHistory: [],
  examInProgress: null,
};

const MAX_TEST_HISTORY = 20;

export async function loadSettings(database: TacRecallDB = db): Promise<Settings> {
  const rows = await database.settings.toArray();
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS) (out as unknown as Record<string, unknown>)[row.key] = row.value;
  }
  if (out.sound !== 'clear' && out.sound !== 'radio') out.sound = 'clear';
  return out;
}

export async function updateSettings(patch: Partial<Settings>, database: TacRecallDB = db): Promise<void> {
  await database.settings.bulkPut(Object.entries(patch).map(([key, value]) => ({ key, value })));
}

export async function addTestResult(result: TestResult, database: TacRecallDB = db): Promise<void> {
  const { testHistory } = await loadSettings(database);
  await updateSettings({ testHistory: [result, ...testHistory].slice(0, MAX_TEST_HISTORY) }, database);
}

/** Updates a saved result, matched by agency and time. */
export async function updateTestResult(agencyId: string, at: string, patch: Partial<TestResult>, database: TacRecallDB = db): Promise<void> {
  const { testHistory } = await loadSettings(database);
  await updateSettings(
    { testHistory: testHistory.map((t) => (t.agencyId === agencyId && t.at === at ? { ...t, ...patch } : t)) },
    database,
  );
}
