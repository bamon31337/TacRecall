import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { itemSpeech } from '../audio/speech';
import type { ItemKind } from '../data/types';
import { cardId, DIRECTIONS } from '../data/types';
import { normalizeNumber, normalizeText } from '../srs/grading';
import { answerCounts, cardLevel, MASTERY_COPY, MASTERY_LEVELS, masteryLevel, type MasteryLevel } from '../srs/stats';
import { useAgencyData } from '../state/hooks';
import {
  CategoryTag,
  inputCls,
  ItemImage,
  ItemNumber,
  Loading,
  MasteryBadge,
  MasteryDot,
  MasteryOption,
  PageHeader,
  Panel,
  Section,
  Segmented,
  SOLID_EXPLAINER,
} from '../ui/components';
import { HearButton } from '../ui/HearButton';
import { ConfusableHints, FamilyList, lookupPath, MnemonicEditor } from '../ui/ItemExtras';

type KindFilter = 'all' | ItemKind;
type MasteryFilter = 'all' | MasteryLevel;

/** Survives leaving Lookup to open an item, so coming back shows the same results. */
const remembered: { query: string; kind: KindFilter; mastery: MasteryFilter } = { query: '', kind: 'all', mastery: 'all' };

export function Dictionary() {
  const data = useAgencyData();
  const [query, setQueryState] = useState(remembered.query);
  const [kind, setKindState] = useState<KindFilter>(remembered.kind);
  const [mastery, setMasteryState] = useState<MasteryFilter>(remembered.mastery);
  const setQuery = (v: string) => setQueryState((remembered.query = v));
  const setKind = (v: KindFilter) => setKindState((remembered.kind = v));
  const setMastery = (v: MasteryFilter) => setMasteryState((remembered.mastery = v));

  const results = useMemo(() => {
    if (!data) return [];
    const q = normalizeText(query);
    const qNum = normalizeNumber(query);
    const typedKind: ItemKind | undefined = /\b(signal|sig)\b/i.test(query) ? 'signal' : /\bcode\b/i.test(query) ? 'code' : undefined;
    const numberQuery = qNum && /^\d/.test(qNum);
    return data.deck.items.filter((i) => {
      if (kind !== 'all' && i.kind !== kind) return false;
      if (numberQuery && typedKind && i.kind !== typedKind) return false;
      if (mastery !== 'all' && masteryLevel(i, data.cards) !== mastery) return false;
      if (!q) return true;
      const cat = data.deck.categoriesById.get(i.categoryId)!.name;
      return (
        (numberQuery && i.number.startsWith(qNum)) ||
        normalizeText(i.meaning).includes(q) ||
        normalizeText(cat).includes(q)
      );
    });
  }, [data, query, kind, mastery]);

  if (!data) return <Loading />;
  const { agency, cards } = data;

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
      <Segmented
        value={mastery}
        onChange={setMastery}
        compact
        options={[
          { value: 'all', label: 'Any' },
          ...MASTERY_LEVELS.map((level) => ({ value: level, label: <MasteryOption level={level} /> })),
        ]}
      />

      <ul className="divide-y divide-line rounded-md border border-line bg-surface">
        {results.map((item) => (
          <li key={item.id}>
            <Link to={lookupPath(item)} className="flex items-center gap-3 px-4 py-2.5 hover:bg-sunken">
              <span className="w-32 shrink-0">
                <ItemNumber item={item} agency={agency} />
              </span>
              <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{item.meaning}</span>
              <MasteryDot level={masteryLevel(item, cards)} />
            </Link>
          </li>
        ))}
        {!results.length && (
          <li className="px-4 py-6 text-center text-muted">
            {mastery !== 'all' ? `No ${MASTERY_COPY[mastery].label.toLowerCase()} items match.` : 'No matches.'}
          </li>
        )}
      </ul>
    </div>
  );
}

export function DictionaryItem() {
  const data = useAgencyData();
  const { itemId = '' } = useParams();
  if (!data) return <Loading />;
  const { deck, agency, cards, reviews, mnemonics, settings } = data;
  const item = deck.itemsById.get(decodeURIComponent(itemId));
  if (!item) {
    return (
      <div>
        <PageHeader title="Not found" back="/lookup" />
      </div>
    );
  }
  const label = agency.kindLabels[item.kind].singular;
  const sideLevels = DIRECTIONS.map((d) => cardLevel(cards.get(cardId(item.id, d))));
  const uneven = new Set(sideLevels).size > 1;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={`${label} ${item.number}`} back="/lookup" historyBack />
      <Panel className="flex flex-col gap-4">
        <ItemImage item={item} agency={agency} show={settings.showImages} />
        <div className="flex items-start justify-between">
          <ItemNumber item={item} agency={agency} size="xl" />
          <HearButton
            text={itemSpeech(item, label)}
            settings={settings}
            showLabel={false}
            iconSize={22}
            className="p-2 text-muted hover:text-ink"
          />
        </div>
        <div>
          <p className="text-2xl leading-tight font-semibold text-ink">{item.meaning}</p>
          <CategoryTag item={item} deck={deck} />
        </div>
        <MasteryBadge level={masteryLevel(item, cards)} detail />
        <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} />
      </Panel>
      <Section title="Each direction">
        <ul className="divide-y divide-line text-sm">
          {DIRECTIONS.map((d) => {
            const c = cards.get(cardId(item.id, d));
            const level = cardLevel(c);
            const { right, missed } = answerCounts(reviews, cardId(item.id, d));
            return (
              <li key={d} className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-ink">{d === 'forward' ? `${item.number} → meaning` : `Meaning → ${item.number}`}</span>
                <span className="flex flex-col items-end gap-0.5 text-right">
                  <MasteryDot level={level} showLabel />
                  {level !== 'new' && (
                    <span className="text-xs text-muted">
                      {right} right, {missed} missed
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted">
          {uneven && 'The item is only as strong as its weaker side, so the badge follows the side you know less well. '}
          {SOLID_EXPLAINER}
        </p>
      </Section>
      {item.confusableWith.length > 0 && (
        <Section title="Related">
          <div className="flex flex-col gap-4">
            <FamilyList item={item} deck={deck} agency={agency} linked />
            <ConfusableHints item={item} deck={deck} agency={agency} linked skipFamily />
          </div>
        </Section>
      )}
    </div>
  );
}
