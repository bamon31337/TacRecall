import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Item } from '../data/types';
import { shuffle } from '../srs/questions';
import { introducedItemIds } from '../srs/queue';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { Button, CategoryTag, ItemImage, ItemNumber, LinkButton, Loading, PageHeader, Panel } from '../ui/components';
import { ConfusableHints, FamilyList, MnemonicEditor } from '../ui/ItemExtras';

/** Ungraded flip cards. Nothing here touches the review schedule. */
export function FlashcardsPage() {
  const data = useAgencyData();
  const [params] = useSearchParams();
  if (!data) return <Loading />;
  const cats = (params.get('cats') ?? '').split(',').filter(Boolean);
  const learnedOnly = params.get('set') !== 'all';
  const front = params.get('front') === 'meaning' ? 'meaning' : 'number';
  const introduced = introducedItemIds(data.cardList);
  const items = data.deck.items.filter((i) => (!cats.length || cats.includes(i.categoryId)) && (!learnedOnly || introduced.has(i.id)));
  return <Deck key={params.toString()} data={data} items={items} front={front} />;
}

function Deck({ data, items: initial, front }: { data: AgencyData; items: Item[]; front: 'number' | 'meaning' }) {
  const [items, setItems] = useState(initial);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (!items.length) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Flashcards" back="/learn" />
        <Panel>
          <p className="text-ink">No cards here yet. Learn a few items first, or include new ones.</p>
        </Panel>
        <LinkButton to="/learn" variant="secondary">
          Back to Learn
        </LinkButton>
      </div>
    );
  }

  const item = items[idx];
  const go = (d: number) => {
    setFlipped(false);
    setIdx((i) => (i + d + items.length) % items.length);
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Flashcards"
        back="/learn"
        right={
          <span className="font-mono text-sm text-muted">
            {idx + 1}/{items.length}
          </span>
        }
      />
      {flipped ? (
        <Back data={data} item={item} onFlip={() => setFlipped(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setFlipped(true)}
          className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-md border border-line bg-surface p-6 text-center"
        >
          {front === 'number' ? (
            <span className="font-mono text-7xl font-semibold tracking-tight text-ink">{item.number}</span>
          ) : (
            <>
              <ItemImage item={item} agency={data.agency} show={data.settings.showImages} className="w-full max-w-[260px]" />
              <span className="text-[26px] leading-tight font-semibold text-ink">{item.meaning}</span>
            </>
          )}
          <span className="label">Tap to flip</span>
        </button>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => go(-1)}>
          Previous
        </Button>
        <Button onClick={() => go(1)}>Next</Button>
      </div>
      <Button
        variant="ghost"
        onClick={() => {
          setItems(shuffle(items));
          setIdx(0);
          setFlipped(false);
        }}
      >
        Shuffle
      </Button>
    </div>
  );
}

function Back({ data, item, onFlip }: { data: AgencyData; item: Item; onFlip: () => void }) {
  const { agency, deck, settings, mnemonics } = data;
  return (
    <Panel className="flex flex-col gap-4">
      <button type="button" onClick={onFlip} className="flex flex-col gap-3 text-left">
        <ItemImage item={item} agency={agency} show={settings.showImages} />
        <ItemNumber item={item} agency={agency} size="xl" />
        <span>
          <span className="block text-2xl leading-tight font-semibold text-ink">{item.meaning}</span>
          <CategoryTag item={item} deck={deck} />
        </span>
      </button>
      <FamilyList item={item} deck={deck} agency={agency} />
      <ConfusableHints item={item} deck={deck} agency={agency} />
      <MnemonicEditor key={item.id} item={item} value={mnemonics.get(item.id)} />
    </Panel>
  );
}
