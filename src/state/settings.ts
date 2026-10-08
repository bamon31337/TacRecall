import { DEFAULT_AGENCY_ID } from '../agencies/registry';
import { db, type TacRecallDB } from './db';

export type AnswerPreference = 'auto' | 'choice' | 'typed';

/** hint: a "show hook" button during questions (using it caps the rating at Hard). after: shown with the answer. off: hidden. */
export type HookDisplay = 'hint' | 'after' | 'off';

export interface TestResult {
  agencyId: string;
  at: string;
  /** Short description of what was tested, for example "All items" or "Codes". */
  label: string;
  correct: number;
  total: number;
}

export interface Settings {
  activeAgencyId: string;
  /** `YYYY-MM-DD`, or null when unknown. */
  examDate: string | null;
  newItemsPerDay: number;
  answerMode: AnswerPreference;
  speakPrompts: boolean;
  speechRate: number;
  showImages: boolean;
  hookDisplay: HookDisplay;
  installHintDismissed: boolean;
  lessonsSeen: string[];
  /** Best speed-drill scores keyed by `${agencyId}:${categoryKey}:${profile}`. */
  speedBests: Record<string, number>;
  /** Most recent practice tests, newest first. */
  testHistory: TestResult[];
}

export const DEFAULT_SETTINGS: Settings = {
  activeAgencyId: DEFAULT_AGENCY_ID,
  examDate: null,
  newItemsPerDay: 10,
  answerMode: 'auto',
  speakPrompts: false,
  speechRate: 1,
  showImages: true,
  hookDisplay: 'after',
  installHintDismissed: false,
  lessonsSeen: [],
  speedBests: {},
  testHistory: [],
};

const MAX_TEST_HISTORY = 20;

export async function loadSettings(database: TacRecallDB = db): Promise<Settings> {
  const rows = await database.settings.toArray();
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS) (out as unknown as Record<string, unknown>)[row.key] = row.value;
  }
  return out;
}

export async function updateSettings(patch: Partial<Settings>, database: TacRecallDB = db): Promise<void> {
  await database.settings.bulkPut(Object.entries(patch).map(([key, value]) => ({ key, value })));
}

export async function addTestResult(result: TestResult, database: TacRecallDB = db): Promise<void> {
  const { testHistory } = await loadSettings(database);
  await updateSettings({ testHistory: [result, ...testHistory].slice(0, MAX_TEST_HISTORY) }, database);
}
