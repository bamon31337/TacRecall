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
import {
  CategoryTag,
  formatDate,
  inputCls,
  ItemImage,
  ItemNumber,
  Loading,
  MasteryDot,
  PageHeader,
  Panel,
  pct,
  Section,
  Segmented,
} from '../ui/components';
import { SpeakerIcon } from '../ui/icons';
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
        className={inputCls}
      />
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'all', label: 'All' },
          { value: 'signal', label: agency.kindLabels.signal.plural },
          { value: 'code', label: agency.kindLabels.code.plural },
        ]}
      />

      {!query && (
        <details className="rounded-md border border-line bg-surface px-4 py-3">
          <summary className="cursor-pointer text-[15px] font-semibold text-ink">Rules to remember</summary>
          <div className="mt-3 flex flex-col gap-3">
            {deck.lessons.map((l) => (
              <div key={l.id}>
                <p className="font-semibold text-ink">{l.title}</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
                  {l.body.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      )}

      <ul className="divide-y divide-line rounded-md border border-line bg-surface">
        {results.map((item) => (
          <li key={item.id}>
            <Link to={`/lookup/${encodeURIComponent(item.id)}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-sunken">
              <span className="w-32 shrink-0">
                <ItemNumber item={item} agency={agency} />
              </span>
              <span className="flex-1 text-[15px] text-ink">{item.meaning}</span>
              <MasteryDot level={masteryLevel(item, cards)} />
            </Link>
          </li>
        ))}
        {!results.length && <li className="px-4 py-6 text-center text-muted">No matches.</li>}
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
    <div className="flex flex-col gap-5">
      <PageHeader title={`${label} ${item.number}`} back="/lookup" />
      <Panel className="flex flex-col gap-4">
        <ItemImage item={item} agency={agency} show={settings.showImages} />
        <div className="flex items-start justify-between">
          <ItemNumber item={item} agency={agency} size="xl" />
          {speechSupported() && (
            <button
              type="button"
              aria-label="Hear it"
              className="p-2 text-muted hover:text-ink"
              onClick={() => void speak(`${label} ${speakableNumber(item.number)}. ${speakableMeaning(item.meaning)}`, settings.speechRate)}
            >
              <SpeakerIcon size={22} />
            </button>
          )}
        </div>
        <div>
          <p className="text-2xl leading-tight font-semibold text-ink">{item.meaning}</p>
          <CategoryTag item={item} deck={deck} />
        </div>
        <MasteryDot level={masteryLevel(item, cards)} showLabel />
        <FamilyList item={item} deck={deck} agency={agency} />
        <ConfusableHints item={item} deck={deck} agency={agency} />
        <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} />
      </Panel>
      <Section title="Your progress">
        <ul className="divide-y divide-line text-sm">
          {DIRECTIONS.map((d) => {
            const c = cards.get(cardId(item.id, d));
            return (
              <li key={d} className="flex justify-between gap-3 py-2">
                <span className="text-ink">{d === 'forward' ? `${item.number} → meaning` : `Meaning → ${item.number}`}</span>
                <span className="text-right text-muted">
                  {c
                    ? `${STATE_LABEL[c.fsrs.state]} · ${pct(retrievability(c.fsrs, now))} recall · next ${formatDate(c.fsrs.due)}`
                    : 'Not learned yet'}
                </span>
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}
