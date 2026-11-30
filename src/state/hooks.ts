import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { getAgency, getDeck } from '../agencies/registry';
import type { AgencyConfig, Deck } from '../data/types';
import type { CardRecord, ReviewRecord } from '../srs/types';
import { db } from './db';
import { DEFAULT_SETTINGS, loadSettings, type Settings } from './settings';

/**
 * Re-renders every minute and whenever the app returns to the foreground, so screens that read
 * `new Date()` while rendering don't keep showing the due counts from hours ago.
 */
export function useClockTick(intervalMs = 60_000): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    const tick = () => setTick((n) => n + 1);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    const timer = window.setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [intervalMs]);
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(() => loadSettings(), []);
}

export interface AgencyData {
  settings: Settings;
  agency: AgencyConfig;
  deck: Deck;
  cardList: CardRecord[];
  cards: Map<string, CardRecord>;
  reviews: ReviewRecord[];
  mnemonics: Map<string, string>;
}

/** Everything a screen needs for the active agency. Undefined while loading from IndexedDB. */
export function useAgencyData(): AgencyData | undefined {
  const settings = useSettings();
  const agencyId = settings?.activeAgencyId ?? DEFAULT_SETTINGS.activeAgencyId;
  const cardList = useLiveQuery(() => db.cards.where('agencyId').equals(agencyId).toArray(), [agencyId]);
  const reviews = useLiveQuery(() => db.reviews.where('agencyId').equals(agencyId).toArray(), [agencyId]);
  const mnemonicRows = useLiveQuery(() => db.mnemonics.where('agencyId').equals(agencyId).toArray(), [agencyId]);

  return useMemo(() => {
    if (!settings || !cardList || !reviews || !mnemonicRows) return undefined;
    return {
      settings,
      agency: getAgency(agencyId),
      deck: getDeck(agencyId),
      cardList,
      cards: new Map(cardList.map((c) => [c.id, c])),
      reviews,
      mnemonics: new Map(mnemonicRows.map((m) => [m.itemId, m.text])),
    };
  }, [settings, agencyId, cardList, reviews, mnemonicRows]);
}
