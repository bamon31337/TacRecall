import { useEffect, useRef, useState } from 'react';
import type { AgencyConfig, Deck, Item } from '../data/types';
import { saveMnemonic } from '../state/progress';

export function MnemonicEditor({ item, value, compact = false }: { item: Item; value: string | undefined; compact?: boolean }) {
  const [text, setText] = useState(value ?? '');
  const [editing, setEditing] = useState(!compact && !value);
  const pending = useRef<string | null>(null);

  const flush = () => {
    if (pending.current === null) return;
    void saveMnemonic(item, pending.current);
    pending.current = null;
  };

  useEffect(() => {
    if (pending.current === null) return;
    const t = setTimeout(flush, 600);
    return () => clearTimeout(t);
  });
  // Save anything still unsaved when the card goes away (for example tapping Next mid-typing).
  useEffect(() => flush, []);

  if (compact && !editing) {
    return value ? (
      <button type="button" onClick={() => setEditing(true)} className="w-full rounded-lg bg-slate-800/70 p-3 text-left text-sm">
        <span className="block text-xs uppercase tracking-wide text-amber-300">Your memory hook</span>
        <span className="text-slate-200">{value}</span>
      </button>
    ) : (
      <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-amber-300 underline-offset-2 hover:underline">
        + Add a memory hook
      </button>
    );
  }

  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wide text-amber-300">Your memory hook</span>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          pending.current = e.target.value;
        }}
        onBlur={() => {
          flush();
          if (compact) setEditing(false);
        }}
        rows={2}
        placeholder={`Make up a picture, rhyme, or story linking ${item.number} to "${item.meaning}". Your own hooks stick best.`}
        className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
      />
    </label>
  );
}

/** "Don't mix up with" list for an item's confusable neighbors. */
export function ConfusableHints({ item, deck, agency }: { item: Item; deck: Deck; agency: AgencyConfig }) {
  if (!item.confusableWith.length) return null;
  const sameMeaning = item.confusableWith
    .map((id) => deck.itemsById.get(id)!)
    .filter((o) => o.kind !== item.kind && o.meaning.toLowerCase() === item.meaning.toLowerCase());
  return (
    <div className="rounded-lg border border-amber-900/60 bg-amber-950/30 p-3 text-sm">
      <p className="mb-1 font-semibold text-amber-200">Don't mix up with</p>
      <ul className="space-y-0.5 text-slate-300">
        {item.confusableWith.map((id) => {
          const o = deck.itemsById.get(id)!;
          return (
            <li key={id}>
              <span className="font-mono font-semibold text-white">
                {agency.kindLabels[o.kind].singular} {o.number}
              </span>{' '}
              {o.meaning}
            </li>
          );
        })}
      </ul>
      {sameMeaning.length > 0 && (
        <p className="mt-2 text-amber-200">
          Same meaning, different list: odd numbers are {agency.kindLabels.signal.plural.toLowerCase()}, even numbers are{' '}
          {agency.kindLabels.code.plural.toLowerCase()}.
        </p>
      )}
    </div>
  );
}

export function FamilyList({ item, deck, agency }: { item: Item; deck: Deck; agency: AgencyConfig }) {
  const fam = deck.families.get(item.familyId)!;
  if (fam.itemIds.length < 2) return null;
  return (
    <div className="rounded-lg bg-slate-800/60 p-3 text-sm">
      <p className="mb-1 font-semibold text-slate-200">
        The {agency.kindLabels[item.kind].singular.toLowerCase()} {fam.base} family
      </p>
      <ul className="space-y-0.5">
        {fam.itemIds.map((id) => {
          const o = deck.itemsById.get(id)!;
          return (
            <li key={id} className={o.id === item.id ? 'text-amber-200' : 'text-slate-300'}>
              <span className="font-mono font-semibold">{o.number}</span> {o.meaning}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
