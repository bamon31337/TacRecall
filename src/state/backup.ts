import type { CardRecord, ReviewRecord } from '../srs/types';
import { db, type MnemonicRecord, type SettingRecord, type TacRecallDB } from './db';

export interface BackupFile {
  app: 'tacrecall';
  version: 1;
  exportedAt: string;
  cards: CardRecord[];
  reviews: ReviewRecord[];
  mnemonics: MnemonicRecord[];
  settings: SettingRecord[];
}

export async function exportData(database: TacRecallDB = db): Promise<BackupFile> {
  const [cards, reviews, mnemonics, settings] = await Promise.all([
    database.cards.toArray(),
    database.reviews.toArray(),
    database.mnemonics.toArray(),
    database.settings.toArray(),
  ]);
  return { app: 'tacrecall', version: 1, exportedAt: new Date().toISOString(), cards, reviews, mnemonics, settings };
}

const toDate = (v: unknown): Date => {
  const d = new Date(v as string);
  if (Number.isNaN(d.getTime())) throw new Error('Backup file has an invalid date.');
  return d;
};

/** Parses and validates a backup, restoring Date objects that JSON turned into strings. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not a TacRecall backup.');
  }
  const b = raw as Partial<BackupFile>;
  if (b?.app !== 'tacrecall' || b.version !== 1 || !Array.isArray(b.cards) || !Array.isArray(b.reviews)) {
    throw new Error('That file is not a TacRecall backup.');
  }
  if (b.cards.some((c) => typeof c?.id !== 'string' || typeof c.fsrs !== 'object' || !c.fsrs)) {
    throw new Error('That backup is damaged: a card is missing its review history.');
  }
  return {
    app: 'tacrecall',
    version: 1,
    exportedAt: String(b.exportedAt ?? ''),
    cards: b.cards.map((c) => ({
      ...c,
      introducedAt: toDate(c.introducedAt),
      fsrs: { ...c.fsrs, due: toDate(c.fsrs.due), last_review: c.fsrs.last_review ? toDate(c.fsrs.last_review) : undefined },
    })),
    reviews: b.reviews.map((r) => ({ ...r, at: toDate(r.at) })),
    mnemonics: (b.mnemonics ?? []).map((m) => ({ ...m, updatedAt: toDate(m.updatedAt) })),
    settings: b.settings ?? [],
  };
}

/** Replaces everything on this device with the backup's contents. */
export async function importData(backup: BackupFile, database: TacRecallDB = db): Promise<void> {
  await database.transaction('rw', [database.cards, database.reviews, database.mnemonics, database.settings], async () => {
    await Promise.all([database.cards.clear(), database.reviews.clear(), database.mnemonics.clear(), database.settings.clear()]);
    await database.cards.bulkAdd(backup.cards);
    await database.reviews.bulkAdd(backup.reviews);
    await database.mnemonics.bulkAdd(backup.mnemonics);
    await database.settings.bulkAdd(backup.settings);
  });
}

export async function deleteAllData(database: TacRecallDB = db): Promise<void> {
  await database.transaction('rw', [database.cards, database.reviews, database.mnemonics, database.settings], async () => {
    await Promise.all([database.cards.clear(), database.reviews.clear(), database.mnemonics.clear(), database.settings.clear()]);
  });
}

/** Saves the backup via the share sheet where available (iOS), otherwise as a download. */
/** Resolves false if the learner closed the share sheet without saving. */
export async function saveBackupFile(backup: BackupFile): Promise<boolean> {
  const d = new Date(backup.exportedAt);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const name = `tacrecall-backup-${day}.json`;
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'TacRecall backup' });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
