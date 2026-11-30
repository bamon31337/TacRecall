import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AgencyConfig, Deck, Item, Lesson } from '../data/types';
import { saveMnemonic } from '../state/progress';
import { updateSettings, type HookDisplay, type Settings } from '../state/settings';
import { Button, Segmented, Switch } from './components';
import { ChevronRightIcon } from './icons';

/**
 * Memory hook editor with an explicit Save button.
 * Unsaved text is still written if the card goes away mid-edit, so nothing typed is lost.
 */
export function MnemonicEditor({ item, value, compact = false }: { item: Item; value: string | undefined; compact?: boolean }) {
  const saved = value ?? '';
  const [text, setText] = useState(saved);
  const [editing, setEditing] = useState(!compact && !saved);
  const [justSaved, setJustSaved] = useState(false);
  const dirty = text.trim() !== saved.trim();
  const latest = useRef({ text, dirty });
  latest.current = { text, dirty };

  useEffect(
    () => () => {
      if (latest.current.dirty) void saveMnemonic(item, latest.current.text);
    },
    [item],
  );

  useEffect(() => {
    if (!justSaved) return;
    const t = setTimeout(() => setJustSaved(false), 2000);
    return () => clearTimeout(t);
  }, [justSaved]);

  const save = async () => {
    await saveMnemonic(item, text);
    setJustSaved(true);
    if (compact || text.trim()) setEditing(false);
  };

  if (!editing) {
    return saved ? (
      <div className="rounded-md border border-dashed border-line bg-paper p-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="label">Your memory hook</span>
          <span className="flex items-center gap-3 text-xs">
            {justSaved && <span className="text-good">Saved</span>}
            <button type="button" onClick={() => setEditing(true)} className="font-semibold text-accent">
              Edit
            </button>
          </span>
        </div>
        <p className="mt-1 text-[15px] text-ink">{saved}</p>
      </div>
    ) : (
      <button type="button" onClick={() => setEditing(true)} className="self-start text-sm font-semibold text-accent">
        + Add a memory hook
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="block">
        <span className="label mb-1 block">Your memory hook</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          placeholder="A picture, rhyme, or story in your own words. Hooks you make up yourself stick best."
          className="w-full rounded-md border border-line bg-paper p-3 text-ink placeholder:text-faint focus:border-ink focus:outline-none"
        />
      </label>
      <div className="flex items-center justify-end gap-2">
        {dirty ? <span className="mr-auto text-xs text-muted">Not saved yet. Kept if you move on.</span> : justSaved && <span className="mr-auto text-xs text-good">Saved</span>}
        {(compact || saved) && (
          <Button
            variant="ghost"
            className="px-3 py-2 text-sm"
            onClick={() => {
              setText(saved);
              setEditing(false);
            }}
          >
            Cancel
          </Button>
        )}
        <Button className="px-4 py-2 text-sm" disabled={!dirty} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </div>
  );
}

export function lookupPath(item: Item): string {
  return `/lookup/${encodeURIComponent(item.id)}`;
}

/**
 * "Don't mix up with" list for an item's confusable neighbors. `linked` makes each one open its Lookup page.
 * `skipFamily` leaves out letter variants of the same number, for screens that already show the family list.
 */
export function ConfusableHints({
  item,
  deck,
  agency,
  linked = false,
  skipFamily = false,
}: {
  item: Item;
  deck: Deck;
  agency: AgencyConfig;
  linked?: boolean;
  skipFamily?: boolean;
}) {
  const others = skipFamily ? item.confusableWith.filter((id) => deck.itemsById.get(id)!.familyId !== item.familyId) : item.confusableWith;
  if (!others.length) return null;
  const sameMeaning = others
    .map((id) => deck.itemsById.get(id)!)
    .filter((o) => o.kind !== item.kind && o.meaning.toLowerCase() === item.meaning.toLowerCase());
  return (
    <div className="border-l-2 border-accent pl-3 text-sm">
      <p className="label mb-1">Don't mix up with</p>
      <ul className="space-y-0.5 text-muted">
        {others.map((id) => {
          const o = deck.itemsById.get(id)!;
          const content = (
            <>
              <span className="font-mono font-semibold text-ink">
                {agency.kindLabels[o.kind].singular} {o.number}
              </span>{' '}
              {o.meaning}
            </>
          );
          return (
            <li key={id}>
              {linked ? (
                <Link to={lookupPath(o)} className="flex items-center justify-between gap-2 py-1 hover:text-ink">
                  <span>{content}</span>
                  <ChevronRightIcon size={14} className="shrink-0 text-faint" />
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>
      {sameMeaning.length > 0 && (
        <p className="mt-2 text-ink">
          Same meaning, different list: odd numbers are {agency.kindLabels.signal.plural.toLowerCase()}, even numbers are{' '}
          {agency.kindLabels.code.plural.toLowerCase()}.
        </p>
      )}
    </div>
  );
}

/** The item's letter-variant family. `linked` makes the other members open their Lookup page. */
export function FamilyList({ item, deck, agency, linked = false }: { item: Item; deck: Deck; agency: AgencyConfig; linked?: boolean }) {
  const fam = deck.families.get(item.familyId)!;
  if (fam.itemIds.length < 2) return null;
  return (
    <div className="text-sm">
      <p className="label mb-1">
        The {agency.kindLabels[item.kind].singular.toLowerCase()} {fam.base} family
      </p>
      <ul className="divide-y divide-line border-y border-line">
        {fam.itemIds.map((id) => {
          const o = deck.itemsById.get(id)!;
          const current = o.id === item.id;
          const row = (
            <>
              <span className="w-10 shrink-0 font-mono">{o.number}</span>
              <span className="min-w-0 flex-1">{o.meaning}</span>
            </>
          );
          return (
            <li key={id}>
              {linked && !current ? (
                <Link to={lookupPath(o)} className="flex items-center gap-3 py-2 text-muted hover:text-ink">
                  {row}
                  <ChevronRightIcon size={14} className="shrink-0 text-faint" />
                </Link>
              ) : (
                <span className={`flex gap-3 ${linked ? 'py-2' : 'py-1'} ${current ? 'font-semibold text-ink' : 'text-muted'}`}>{row}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The agency's memory rules (odd/even and so on), each one collapsed to its title. */
export function RulesList({ lessons }: { lessons: Lesson[] }) {
  return (
    <ul className="divide-y divide-line rounded-md border border-line bg-surface">
      {lessons.map((l) => (
        <li key={l.id}>
          <details className="group px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[15px] font-semibold text-ink">
              {l.title}
              <ChevronRightIcon size={16} className="shrink-0 text-faint transition group-open:rotate-90" />
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
              {l.body.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}

const HOOK_OPTIONS: { value: HookDisplay; label: string }[] = [
  { value: 'after', label: 'After answering' },
  { value: 'hint', label: 'As a hint' },
  { value: 'off', label: 'Hidden' },
];

/** Picture and memory-hook visibility. Saved as settings, so they carry over to every session. */
export function DisplayOptions({ settings }: { settings: Settings }) {
  return (
    <div className="flex flex-col gap-4">
      <Switch
        label="Show pictures"
        hint="A photo for each item. Never shown with a number question, since it would give the answer away."
        checked={settings.showImages}
        onChange={(v) => void updateSettings({ showImages: v })}
      />
      <div>
        <span className="block text-[15px] text-ink">Memory hooks during questions</span>
        <span className="mb-2 block text-xs text-muted">
          {settings.hookDisplay === 'hint'
            ? 'A "Show my hook" button appears. Using it counts the answer as shaky, so the card comes back sooner.'
            : settings.hookDisplay === 'after'
              ? 'Your hook is shown with the answer.'
              : 'Hooks stay out of sight. Good for testing yourself closer to the exam.'}
        </span>
        <Segmented value={settings.hookDisplay} options={HOOK_OPTIONS} onChange={(v) => void updateSettings({ hookDisplay: v })} />
      </div>
    </div>
  );
}
