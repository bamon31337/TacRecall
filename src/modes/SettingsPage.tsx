import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AGENCIES, getAgency, getDeck } from '../agencies/registry';
import { playSound, speechSupported } from '../audio/speech';
import { deleteAllData, exportData, importData, parseBackup, saveBackupFile } from '../state/backup';
import { useSettings } from '../state/hooks';
import { updateSettings, type AnswerPreference, type Sound, type Speaker, type ThemePreference } from '../state/settings';
import { isIos, isStandalone, isStoragePersisted, requestPersistentStorage } from '../state/storage';
import { Button, inputCls, Loading, PageHeader, Panel, reveal, Section, Segmented, Switch } from '../ui/components';
import { DisplayOptions } from '../ui/ItemExtras';

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[15px] text-ink">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Fetches every picture once so the service worker caches them for offline use. */
async function saveImagesOffline(urls: string[]): Promise<number> {
  const results = await Promise.allSettled(urls.map((u) => fetch(u).then((r) => r.ok)));
  return results.filter((r) => r.status === 'fulfilled' && r.value).length;
}

export function SettingsPage() {
  const settings = useSettings();
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [imageMessage, setImageMessage] = useState<string | null>(null);
  const [radioNote, setRadioNote] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (confirmDelete) reveal(confirmRef.current);
  }, [confirmDelete]);

  useEffect(() => {
    void isStoragePersisted().then(setPersisted);
  }, []);

  if (!settings) return <Loading />;
  const agency = getAgency(settings.activeAgencyId);
  const imageUrls = getDeck(agency.id)
    .items.map((i) => agency.imageFor(i))
    .filter((u): u is string => !!u);

  const onImport = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      if (!window.confirm('Replace all progress on this device with this backup?')) return;
      await importData(backup);
      setMessage(`Restored backup from ${new Date(backup.exportedAt).toLocaleDateString()}.`);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" back="/" />

      <Section title="Appearance">
        <Panel>
          <span className="mb-1.5 block text-[15px] text-ink">Theme</span>
          <Segmented<ThemePreference>
            value={settings.theme}
            onChange={(theme) => {
              document.documentElement.dataset.theme = theme;
              void updateSettings({ theme });
            }}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System' },
            ]}
          />
          <p className="mt-2 text-xs text-muted">System follows the Light or Dark setting on this phone.</p>
        </Panel>
      </Section>

      <Section title="Study plan">
        <Panel className="flex flex-col gap-4">
          {AGENCIES.length > 1 && (
            <Field label="Agency">
              <select className={inputCls} value={settings.activeAgencyId} onChange={(e) => void updateSettings({ activeAgencyId: e.target.value })}>
                {AGENCIES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.shortName}: {a.fullName}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field label="Exam date" hint="Reviews are timed so every card comes back before the exam, and get stricter in the last two weeks.">
            <div className="flex gap-2">
              <input
                type="date"
                className={inputCls}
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

          <Field
            label="New items per day"
            hint="The cap Home shows as “new left of …”. Each item is practiced both ways. Spreading them out beats cramming one category."
          >
            <select className={inputCls} value={settings.newItemsPerDay} onChange={(e) => void updateSettings({ newItemsPerDay: Number(e.target.value) })}>
              {[...new Set([5, 8, 10, 15, 20, 25, 30, 40, settings.newItemsPerDay])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
            </select>
          </Field>

          <Field label="Answer style in reviews" hint="Automatic starts with multiple choice and switches to typing once you know an item.">
            <select className={inputCls} value={settings.answerMode} onChange={(e) => void updateSettings({ answerMode: e.target.value as AnswerPreference })}>
              <option value="auto">Automatic (recommended)</option>
              <option value="choice">Always multiple choice</option>
              <option value="typed">Always type the answer</option>
            </select>
          </Field>
        </Panel>
      </Section>

      <Section title="Pictures and hooks">
        <Panel className="flex flex-col gap-4">
          <DisplayOptions settings={settings} />
          {imageUrls.length > 0 && (
            <div className="border-t border-line pt-4">
              <p className="text-[15px] text-ink">Offline pictures</p>
              <p className="mb-2 text-xs text-muted">
                Pictures download the first time you see each one. Save them all now (about 2 MB) to have every picture without a
                connection.
              </p>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setImageMessage('Saving…');
                  void saveImagesOffline(imageUrls).then((n) => setImageMessage(`Saved ${n} of ${imageUrls.length} pictures.`));
                }}
              >
                Save all pictures for offline
              </Button>
              {imageMessage && <p className="mt-2 text-sm text-muted">{imageMessage}</p>}
            </div>
          )}
        </Panel>
      </Section>

      {speechSupported() && (
        <Section title="Sound">
          <Panel className="flex flex-col gap-4">
            <Switch
              label="Read questions aloud"
              hint="Hearing and seeing each item builds a second memory path."
              checked={settings.speakPrompts}
              onChange={(v) => void updateSettings({ speakPrompts: v })}
            />
            <div>
              <span className="mb-1 block text-[15px] text-ink">How it sounds</span>
              <Segmented
                value={settings.sound}
                onChange={(v: Sound) => void updateSettings({ sound: v })}
                options={[
                  { value: 'clear', label: 'Clear' },
                  { value: 'radio', label: 'Radio' },
                ]}
              />
              <span className="mt-1 block text-xs text-muted">
                Hear it uses this in learning, review, tests, flashcards, and lookup. Clear is this phone&apos;s voice. Radio is a dispatcher
                through a handheld speaker. It downloads once (about 30 MB) and then stays on this phone.
              </span>
            </div>
            <div>
              <span className="mb-1 block text-[15px] text-ink">Speaker</span>
              <Segmented
                value={settings.speaker}
                onChange={(v: Speaker) => void updateSettings({ speaker: v })}
                options={[
                  { value: 'female', label: 'Female' },
                  { value: 'male', label: 'Male' },
                ]}
              />
              <span className="mt-1 block text-xs text-muted">
                Clear uses a voice of that gender on this phone. Radio uses Luna or Bruno.
              </span>
            </div>
            <Field label="Voice speed">
              <select className={inputCls} value={settings.speechRate} onChange={(e) => void updateSettings({ speechRate: Number(e.target.value) })}>
                <option value={0.8}>Slow</option>
                <option value={1}>Normal</option>
                <option value={1.2}>Fast</option>
              </select>
            </Field>
            <Button
              variant="secondary"
              onClick={() => {
                const sound = settings.sound;
                setRadioNote(sound === 'radio' ? 'Getting the radio voice ready…' : null);
                void playSound('Signal 33. In service.', {
                  sound,
                  rate: settings.speechRate,
                  speaker: settings.speaker,
                }).then((heard) => setRadioNote(sound === 'radio' && heard === 'clear' ? 'The radio voice did not load, so that was the clear voice.' : null));
              }}
            >
              Hear a sample
            </Button>
            {radioNote && <p className="text-sm text-muted">{radioNote}</p>}
          </Panel>
        </Section>
      )}

      <Section title="Your data">
        <Panel className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            Progress is stored only on this device, in this browser. Nothing is sent anywhere. Anyone else using the app on their own phone
            has their own separate progress.
          </p>
          {isIos() && !isStandalone() && (
            <p className="border-l-2 border-accent pl-3 text-sm text-ink">
              Add the app to your Home Screen (Share, then Add to Home Screen). Otherwise Safari may clear your progress if you don't open it
              for a while.
            </p>
          )}
          <p className="text-sm text-ink">
            Protected from automatic cleanup: <span className="font-semibold">{persisted === null ? 'unknown' : persisted ? 'yes' : 'not yet'}</span>
            {persisted === false && (
              <button type="button" className="ml-2 font-semibold text-accent" onClick={() => void requestPersistentStorage().then(setPersisted)}>
                Ask again
              </button>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                void exportData()
                  .then(saveBackupFile)
                  .then((saved) => saved && setMessage('Backup exported.'))
              }
            >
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
          {message && <p className="text-sm text-ink">{message}</p>}

          {confirmDelete ? (
            <div ref={confirmRef} className="scroll-mb-2 rounded-md border border-bad bg-bad-soft p-3">
              <p className="text-sm text-ink">
                This permanently erases all progress, memory hooks, and settings on this device. Export a backup first if you might want it
                later.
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
            <Button variant="ghost" className="text-bad!" onClick={() => setConfirmDelete(true)}>
              Delete all my data
            </Button>
          )}
        </Panel>
      </Section>

      <p className="text-center text-xs text-faint">
        TacRecall v{__APP_VERSION__} · {agency.fullName}
      </p>
    </div>
  );
}
