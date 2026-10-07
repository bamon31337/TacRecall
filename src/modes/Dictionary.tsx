import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { State } from 'ts-fsrs';
import { speak, speakableMeaning, speakableNumber, speechSupported } from '../audio/speech';
import type { ItemKind } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { normalizeNumber, normalizeText } from '../srs/grading';
import { retrievability } from '../srs/scheduler';
import { masteryLevel } from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import { CategoryTag, formatDate, ItemNumber, Loading, MasteryDot, PageHeader, Panel, pct } from '../ui/components';
import { ConfusableHints, FamilyList, MnemonicEditor } from '../ui/ItemExtras';

type KindFilter = 'all' | ItemKind;

export function Dictionary() {
  const data = useAgencyData();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');

  const results = useMemo(() => {
    if (!data) return [];
    const q = normalizeText(query);
    const qNum = normalizeNumber(query);
    return data.deck.items.filter((i) => {
      if (kind !== 'all' && i.kind !== kind) return false;
      if (!q) return true;
      const cat = data.deck.categoriesById.get(i.categoryId)!.name;
      return (
        (qNum && /^\d/.test(qNum) && i.number.startsWith(qNum)) ||
        normalizeText(i.meaning).includes(q) ||
        normalizeText(cat).includes(q)
      );
    });
  }, [data, query, kind]);

  if (!data) return <Loading />;
  const { agency, deck, cards } = data;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Lookup" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search number, meaning, or category"
        autoCorrect="off"
        className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
      />
      <div className="flex gap-2">
        {(['all', 'signal', 'code'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`rounded-full px-3 py-1 text-sm ${kind === k ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
          >
            {k === 'all' ? 'All' : agency.kindLabels[k].plural}
          </button>
        ))}
      </div>

      {!query && (
        <details className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <summary className="cursor-pointer font-semibold text-amber-300">Rules to remember</summary>
          <div className="mt-3 flex flex-col gap-3">
            {deck.lessons.map((l) => (
              <div key={l.id}>
                <p className="font-semibold text-white">{l.title}</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-300">
                  {l.body.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}

      <ul className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900/80">
        {results.map((item) => (
          <li key={item.id}>
            <Link to={`/lookup/${encodeURIComponent(item.id)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-800/60">
              <span className="w-32 shrink-0">
                <ItemNumber item={item} agency={agency} />
              </span>
              <span className="flex-1 text-slate-200">{item.meaning}</span>
              <MasteryDot level={masteryLevel(item, cards)} />
            </Link>
          </li>
        ))}
        {!results.length && <li className="px-4 py-6 text-center text-slate-500">No matches.</li>}
      </ul>
    </div>
  );
}

const STATE_LABEL: Record<State, string> = {
  [State.New]: 'New',
  [State.Learning]: 'Learning',
  [State.Review]: 'Review',
  [State.Relearning]: 'Relearning',
};

export function DictionaryItem() {
  const data = useAgencyData();
  const { itemId = '' } = useParams();
  if (!data) return <Loading />;
  const { deck, agency, cards, mnemonics, settings } = data;
  const item = deck.itemsById.get(decodeURIComponent(itemId));
  if (!item) {
    return (
      <div>
        <PageHeader title="Not found" back="/lookup" />
      </div>
    );
  }
  const now = new Date();
  const label = agency.kindLabels[item.kind].singular;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={`${label} ${item.number}`} back="/lookup" />
      <Panel className="flex flex-col gap-3">
        <div className="flex items-start justify-between">
          <ItemNumber item={item} agency={agency} size="xl" />
          {speechSupported() && (
            <button
              type="button"
              aria-label="Hear it"
              className="rounded-lg px-2 py-1 text-xl text-slate-400 hover:text-white"
              onClick={() => void speak(`${label} ${speakableNumber(item.number)}. ${speakableMeaning(item.meaning)}`, settings.speechRate)}
            >
              🔊
            </button>
          )}
        </div>
        <p className="text-2xl font-semibold text-white">{item.meaning}</p>
        <CategoryTag item={item} deck={deck} />
        <MasteryDot level={masteryLevel(item, cards)} showLabel />
        <FamilyList item={item} deck={deck} agency={agency} />
        <ConfusableHints item={item} deck={deck} agency={agency} />
        <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} />
      </Panel>
      <Panel>
        <h2 className="mb-2 font-semibold text-white">Your progress</h2>
        <ul className="space-y-2 text-sm">
          {DIRECTIONS.map((d) => {
            const c = cards.get(cardId(item.id, d));
            return (
              <li key={d} className="flex justify-between gap-2 text-slate-300">
                <span>{d === 'forward' ? `${item.number} → meaning` : `Meaning → ${item.number}`}</span>
                <span className="text-right text-slate-400">
                  {c
                    ? `${STATE_LABEL[c.fsrs.state]} · ${pct(retrievability(c.fsrs, now))} recall · next ${formatDate(c.fsrs.due)}`
                    : 'Not learned yet'}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
