import { DEFAULT_AGENCY_ID } from '../agencies/registry';
import { db, type TacRecallDB } from './db';

export type AnswerPreference = 'auto' | 'choice' | 'typed';

export interface Settings {
  activeAgencyId: string;
  /** `YYYY-MM-DD`, or null when unknown. */
  examDate: string | null;
  newItemsPerDay: number;
  answerMode: AnswerPreference;
  speakPrompts: boolean;
  speechRate: number;
  installHintDismissed: boolean;
  lessonsSeen: string[];
  /** Best speed-drill scores keyed by `${agencyId}:${categoryKey}:${profile}`. */
  speedBests: Record<string, number>;
}

export const DEFAULT_SETTINGS: Settings = {
  activeAgencyId: DEFAULT_AGENCY_ID,
  examDate: null,
  newItemsPerDay: 10,
  answerMode: 'auto',
  speakPrompts: false,
  speechRate: 1,
  installHintDismissed: false,
  lessonsSeen: [],
  speedBests: {},
};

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
