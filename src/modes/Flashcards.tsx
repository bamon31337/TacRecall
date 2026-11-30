import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { itemSpeech, promptSpeech, stopSpeaking } from '../audio/speech';
import type { Item } from '../data/types';
import { shuffle } from '../srs/questions';
import { useAgencyData, type AgencyData } from '../state/hooks';
import { Button, CategoryTag, ItemImage, ItemNumber, Loading, PageHeader, Panel, Segmented } from '../ui/components';
import { HearButton } from '../ui/HearButton';
import { ConfusableHints, FamilyList, MnemonicEditor } from '../ui/ItemExtras';

/** Movement before a gesture counts as horizontal or vertical. */
const SWIPE_LOCK = 10;
/** Horizontal travel that changes the card. A shorter drag snaps back. */
const SWIPE_COMMIT = 56;

/** Ungraded flip cards through the whole deck. Nothing here touches the review schedule. */
export function FlashcardsPage() {
  const data = useAgencyData();
  if (!data) return <Loading />;
  return <Deck data={data} items={data.deck.items} />;
}

function Deck({ data, items: initial }: { data: AgencyData; items: Item[] }) {
  const [items, setItems] = useState(() => shuffle(initial));
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [front, setFront] = useState<'number' | 'meaning'>('number');
  const [peeked, setPeeked] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; id: number; axis: 'x' | 'y' | null } | null>(null);
  const suppressClick = useRef(false);

  const item = items[idx];
  const go = (d: number) => {
    stopSpeaking();
    setFlipped(false);
    setPeeked(false);
    setIdx((i) => (i + d + items.length) % items.length);
    pageRef.current?.closest('main')?.scrollTo({ top: 0 });
  };
  const flip = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    stopSpeaking();
    setFlipped((v) => !v);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-no-swipe], a, textarea, input, select, label')) return;
    if (target.closest('button') && !target.closest('[data-card]')) return;
    // Leave the screen edge for the browser's back swipe.
    if (e.clientX < 16) return;
    gesture.current = { x: e.clientX, y: e.clientY, id: e.pointerId, axis: null };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const x = e.clientX - g.x;
    const y = e.clientY - g.y;
    if (!g.axis) {
      if (Math.hypot(x, y) < SWIPE_LOCK) return;
      g.axis = Math.abs(x) > Math.abs(y) ? 'x' : 'y';
      if (g.axis === 'y') {
        gesture.current = null;
        return;
      }
      setDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Capture is optional. The move events still bubble when the finger stays on the page.
      }
    }
    setDragX(Math.sign(x) * Math.min(Math.abs(x), 120));
  };

  const endGesture = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const x = e.clientX - g.x;
    if (g.axis === 'x') {
      suppressClick.current = true;
      if (Math.abs(x) >= SWIPE_COMMIT) go(x < 0 ? 1 : -1);
      // A tap's click arrives after pointerup. Clear the flag if no click follows.
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 50);
    }
    gesture.current = null;
    setDragging(false);
    setDragX(0);
  };

  return (
    <div ref={pageRef} className="flex touch-pan-y flex-col gap-4" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endGesture} onPointerCancel={endGesture}>
      <PageHeader
        title="Flashcards"
        back="/review"
        right={
          <span className="font-mono text-sm text-muted">
            {idx + 1}/{items.length}
          </span>
        }
      />
      <Segmented
        value={front}
        onChange={(v) => {
          stopSpeaking();
          setFront(v);
          setFlipped(false);
          setPeeked(false);
        }}
        options={[
          { value: 'number', label: 'Number first' },
          { value: 'meaning', label: 'Meaning first' },
        ]}
      />
      <div
        data-card
        className={`flex select-none flex-col ${data.settings.showImages ? 'min-h-[25rem]' : 'min-h-[16rem]'}`}
        style={{
          transform: dragX ? `translateX(${dragX}px)` : undefined,
          transition: dragging ? 'none' : 'transform 160ms ease-out',
        }}
      >
        {flipped ? (
          <Back data={data} item={item} showPicture={front === 'number'} onFlip={flip} />
        ) : (
          <Front data={data} item={item} front={front} peeked={peeked} onPeek={() => setPeeked(true)} onFlip={flip} />
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => go(-1)}>
          Previous
        </Button>
        <Button onClick={() => go(1)}>Next</Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted">Swipe the card to move</p>
        <button
          type="button"
          className="shrink-0 text-sm font-semibold text-accent"
          onClick={() => {
            setItems(shuffle(items));
            setIdx(0);
            setFlipped(false);
            setPeeked(false);
            pageRef.current?.closest('main')?.scrollTo({ top: 0 });
          }}
        >
          Shuffle
        </button>
      </div>
      {flipped && (
        <div className="flex flex-col gap-4">
          <FamilyList item={item} deck={data.deck} agency={data.agency} linked />
          <ConfusableHints item={item} deck={data.deck} agency={data.agency} linked skipFamily />
          {data.settings.hookDisplay !== 'off' && (
            <div data-no-swipe>
              <MnemonicEditor key={item.id} item={item} value={data.mnemonics.get(item.id)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Front({
  data,
  item,
  front,
  peeked,
  onPeek,
  onFlip,
}: {
  data: AgencyData;
  item: Item;
  front: 'number' | 'meaning';
  peeked: boolean;
  onPeek: () => void;
  onFlip: () => void;
}) {
  const { settings, mnemonics } = data;
  const hook = mnemonics.get(item.id);
  const canPeek = settings.hookDisplay === 'hint' && !!hook;
  return (
    <div className="flex flex-1 flex-col gap-3">
      <button
        type="button"
        onClick={onFlip}
        className="flex min-h-52 flex-1 flex-col items-center justify-center gap-3 rounded-md border border-line bg-surface p-6 text-center"
      >
        {front === 'number' ? (
          <span className="font-mono text-7xl font-semibold tracking-tight text-ink">{item.number}</span>
        ) : (
          <>
            <ItemImage item={item} agency={data.agency} show={settings.showImages} className="w-full max-w-[200px]" />
            <span className="text-[26px] leading-tight font-semibold text-ink">{item.meaning}</span>
          </>
        )}
        <span className="label">Tap to flip</span>
      </button>
      <HearButton
        text={promptSpeech(item, front === 'number' ? 'forward' : 'reverse', data.agency.kindLabels[item.kind].singular)}
        settings={settings}
        className="self-center inline-flex items-center gap-1.5 pb-1 text-sm text-muted hover:text-ink"
      />
      {canPeek &&
        (peeked ? (
          <div data-no-swipe className="rounded-md border border-dashed border-line bg-paper p-3 text-[15px]">
            <span className="label mb-1 block">Your memory hook</span>
            {hook}
          </div>
        ) : (
          <button type="button" data-no-swipe className="self-center text-sm font-semibold text-accent" onClick={onPeek}>
            Show my memory hook
          </button>
        ))}
    </div>
  );
}

function Back({
  data,
  item,
  showPicture,
  onFlip,
}: {
  data: AgencyData;
  item: Item;
  showPicture: boolean;
  onFlip: () => void;
}) {
  const { agency, deck, settings } = data;
  return (
    <Panel className="flex flex-1 flex-col justify-center gap-3">
      <button type="button" onClick={onFlip} className="flex flex-col items-center gap-3 text-center">
        {showPicture && (
          <ItemImage item={item} agency={agency} show={settings.showImages} className="w-full max-w-[200px]" />
        )}
        <ItemNumber item={item} agency={agency} size="xl" />
        <span>
          <span className="block text-2xl leading-tight font-semibold text-ink">{item.meaning}</span>
          <CategoryTag item={item} deck={deck} />
        </span>
      </button>
      <HearButton text={itemSpeech(item, agency.kindLabels[item.kind].singular)} settings={settings} className="self-center inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink" />
    </Panel>
  );
}
