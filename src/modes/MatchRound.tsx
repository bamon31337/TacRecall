import { useMemo, useRef, useState } from 'react';
import type { Item } from '../data/types';
import { cardId } from '../data/types';
import { matchGroups } from '../srs/practice';
import { shuffle } from '../srs/questions';
import { ratingFor } from '../srs/scheduler';
import type { StudyMode } from '../srs/types';
import type { AgencyData } from '../state/hooks';
import { recordAnswer } from '../state/progress';
import { Button } from '../ui/components';
import { addResult, emptySummary, type SessionSummary } from './QuizRunner';

type Pick = { side: 'number' | 'meaning'; id: string };

/**
 * Boards of up to five numbers and five meanings; tap one of each to pair them.
 * Only the first try on each item counts, and it is saved against the number-to-meaning card.
 */
export function MatchRound({
  data,
  items,
  mode,
  recordUnlearned = true,
  onFinish,
}: {
  data: AgencyData;
  items: Item[];
  mode: StudyMode;
  recordUnlearned?: boolean;
  onFinish: (s: SessionSummary) => void;
}) {
  const [groups] = useState(() => matchGroups(items));
  const [groupIdx, setGroupIdx] = useState(0);
  const [pick, setPick] = useState<Pick | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const summary = useRef(emptySummary());

  const group = groups[groupIdx];
  const shuffled = useMemo(() => shuffle(group ?? []), [group]);
  if (!group) return null;
  const done = group.every((i) => matched.has(i.id));
  // A finished board lines each meaning up beside its number, so the rows read as the right pairs.
  const meanings = done ? group : shuffled;
  const boardMatched = group.filter((i) => matched.has(i.id));
  const answered = summary.current.answered + boardMatched.length;
  const firstTry = summary.current.correct + boardMatched.filter((i) => !missed.has(i.id)).length;

  const choose = (p: Pick) => {
    if (done || matched.has(p.id)) return;
    if (!pick || pick.side === p.side) {
      setPick(pick?.id === p.id && pick.side === p.side ? null : p);
      return;
    }
    setPick(null);
    if (pick.id === p.id) {
      setMatched(new Set(matched).add(p.id));
    } else {
      setMissed(new Set(missed).add(pick.id));
      setFlash([`${pick.side}:${pick.id}`, `${p.side}:${p.id}`]);
      setTimeout(() => setFlash([]), 600);
    }
  };

  const next = async () => {
    setBusy(true);
    for (const item of group) {
      const correct = !missed.has(item.id);
      const id = cardId(item.id, 'forward');
      if (recordUnlearned || data.cards.has(id)) {
        await recordAnswer({
          item,
          direction: 'forward',
          grade: ratingFor({ outcome: correct ? 'correct' : 'wrong', format: 'match', direction: 'forward', ms: 0 }),
          outcome: correct ? 'correct' : 'wrong',
          format: 'match',
          mode,
          ms: 0,
        });
      }
    }
    // Added only after every save, together with the board change below, so the header never counts this board twice.
    for (const item of group) addResult(summary.current, { itemId: item.id, cardId: cardId(item.id, 'forward'), correct: !missed.has(item.id) });
    setBusy(false);
    if (groupIdx + 1 >= groups.length) {
      onFinish({ ...summary.current });
      return;
    }
    setGroupIdx(groupIdx + 1);
    setMatched(new Set());
    setMissed(new Set());
  };

  const cellCls = (side: Pick['side'], item: Item) => {
    const key = `${side}:${item.id}`;
    if (matched.has(item.id)) return missed.has(item.id) ? 'border-warn bg-sunken text-muted' : 'border-good bg-good-soft text-ink';
    if (flash.includes(key)) return 'border-bad bg-bad-soft text-ink';
    if (pick?.side === side && pick.id === item.id) return 'border-ink bg-ink text-paper';
    return 'border-line bg-surface text-ink hover:border-muted';
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between font-mono text-xs text-muted">
        <span>
          Board {groupIdx + 1} of {groups.length}
        </span>
        <span>
          {firstTry}/{answered} first try
        </span>
      </div>
      <p className="text-sm text-muted">Tap a number, then its meaning.</p>
      <div className="grid grid-cols-[5.5rem_1fr] gap-2">
        <div className="flex flex-col gap-2">
          {group.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={matched.has(item.id)}
              onClick={() => choose({ side: 'number', id: item.id })}
              className={`min-h-14 rounded-md border px-2 font-mono text-xl font-semibold transition ${cellCls('number', item)}`}
            >
              {item.number}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {meanings.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={matched.has(item.id)}
              onClick={() => choose({ side: 'meaning', id: item.id })}
              className={`min-h-14 rounded-md border px-3 text-left text-[15px] leading-snug transition ${cellCls('meaning', item)}`}
            >
              {item.meaning}
            </button>
          ))}
        </div>
      </div>
      {done && (
        <div className="flex flex-col gap-3 rounded-md border-l-4 border-good bg-surface p-4">
          <p className="font-semibold text-ink">
            {missed.size ? `${group.length - missed.size} of ${group.length} on the first try` : 'All matched on the first try'}
          </p>
          {missed.size > 0 && (
            <ul className="text-sm text-muted">
              {group
                .filter((i) => missed.has(i.id))
                .map((i) => (
                  <li key={i.id}>
                    <span className="font-mono font-semibold text-ink">{i.number}</span> {i.meaning}
                  </li>
                ))}
            </ul>
          )}
          <Button onClick={() => void next()} disabled={busy}>
            {groupIdx + 1 >= groups.length ? 'See results' : 'Next board'}
          </Button>
        </div>
      )}
    </div>
  );
}
