import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AGENCIES } from '../agencies/registry';
import { speak, speechSupported } from '../audio/speech';
import { deleteAllData, exportData, importData, parseBackup, saveBackupFile } from '../state/backup';
import { useSettings } from '../state/hooks';
import { updateSettings, type AnswerPreference } from '../state/settings';
import { isIos, isStandalone, isStoragePersisted, requestPersistentStorage } from '../state/storage';
import { Button, Loading, PageHeader, Panel } from '../ui/components';

const selectCls =
  'w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-white focus:border-amber-400 focus:outline-none';

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-200">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function SettingsPage() {
  const settings = useSettings();
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  if (!settings) return <Loading />;

  const onImport = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      if (!window.confirm('Replace all progress on this device with this backup?')) return;
      await importData(backup);
      setMessage(`Restored backup from ${backup.exportedAt.slice(0, 10)}.`);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" back="/" />

      <Panel className="flex flex-col gap-4">
        <Field label="Agency" hint="More agencies may be added later.">
          <select
            className={selectCls}
            value={settings.activeAgencyId}
            onChange={(e) => void updateSettings({ activeAgencyId: e.target.value })}
          >
            {AGENCIES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.shortName}: {a.fullName}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Exam date" hint="Reviews are timed so every card comes back before the exam, and get stricter in the last two weeks.">
          <div className="flex gap-2">
            <input
              type="date"
              className={selectCls}
              value={settings.examDate ?? ''}
              onChange={(e) => void updateSettings({ examDate: e.target.value || null })}
            />
            {settings.examDate && (
              <Button variant="secondary" onClick={() => void updateSettings({ examDate: null })}>
                Clear
              </Button>
            )}
          </div>
        </Field>

        <Field label="New items per day" hint="Each item is practiced both ways (number to meaning, and meaning to number).">
          <select
            className={selectCls}
            value={settings.newItemsPerDay}
            onChange={(e) => void updateSettings({ newItemsPerDay: Number(e.target.value) })}
          >
            {[...new Set([5, 8, 10, 15, 20, 25, 30, 40, settings.newItemsPerDay])]
              .sort((a, b) => a - b)
              .map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
          </select>
        </Field>

        <Field label="Answer style" hint="Automatic starts with multiple choice and switches to typing once you know an item.">
          <select
            className={selectCls}
            value={settings.answerMode}
            onChange={(e) => void updateSettings({ answerMode: e.target.value as AnswerPreference })}
          >
            <option value="auto">Automatic (recommended)</option>
            <option value="choice">Always multiple choice</option>
            <option value="typed">Always type the answer</option>
          </select>
        </Field>
      </Panel>

      {speechSupported() && (
        <Panel className="flex flex-col gap-4">
          <label className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-medium text-slate-200">Read questions aloud</span>
              <span className="block text-xs text-slate-500">Hearing and seeing each item builds a second memory path.</span>
            </span>
            <input
              type="checkbox"
              className="h-6 w-6 accent-amber-400"
              checked={settings.speakPrompts}
              onChange={(e) => void updateSettings({ speakPrompts: e.target.checked })}
            />
          </label>
          <Field label="Voice speed">
            <div className="flex gap-2">
              <select
                className={selectCls}
                value={settings.speechRate}
                onChange={(e) => void updateSettings({ speechRate: Number(e.target.value) })}
              >
                <option value={0.8}>Slow</option>
                <option value={1}>Normal</option>
                <option value={1.2}>Fast</option>
              </select>
              <Button variant="secondary" onClick={() => void speak('Signal 33. In service.', settings.speechRate)}>
                Test
              </Button>
            </div>
          </Field>
        </Panel>
      )}

      <Panel className="flex flex-col gap-3">
        <h2 className="font-semibold text-white">Your data</h2>
        <p className="text-sm text-slate-400">
          Progress is stored only on this device, in this browser. Nothing is sent anywhere. Anyone else using the app on their own phone has
          their own separate progress.
        </p>
        {isIos() && !isStandalone() && (
          <p className="rounded-lg bg-amber-950/40 p-2 text-sm text-amber-200">
            Add the app to your Home Screen (Share, then Add to Home Screen). Otherwise Safari may clear your progress if you don't open
            it for a while.
          </p>
        )}
        <p className="text-sm text-slate-300">
          Protected from automatic cleanup:{' '}
          <span className="font-semibold">{persisted === null ? 'unknown' : persisted ? 'yes' : 'not yet'}</span>
          {persisted === false && (
            <button
              type="button"
              className="ml-2 text-amber-300 underline"
              onClick={() => void requestPersistentStorage().then(setPersisted)}
            >
              Ask again
            </button>
          )}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => void exportData().then(saveBackupFile)}>
            Export backup
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            Import backup
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onImport(f);
            e.target.value = '';
          }}
        />
        {message && <p className="text-sm text-amber-200">{message}</p>}

        {confirmDelete ? (
          <div className="rounded-lg border border-red-800 bg-red-950/40 p-3">
            <p className="text-sm text-red-100">
              This permanently erases all progress, memory hooks, and settings on this device. Export a backup first if you might want
              it later.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() =>
                  void deleteAllData().then(() => {
                    setConfirmDelete(false);
                    setMessage('All data deleted.');
                  })
                }
              >
                Delete everything
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="ghost" className="text-red-300" onClick={() => setConfirmDelete(true)}>
            Delete all my data
          </Button>
        )}
      </Panel>

      <p className="text-center text-xs text-slate-600">TacRecall v{__APP_VERSION__}</p>
    </div>
  );
}
