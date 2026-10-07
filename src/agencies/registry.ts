import type { AgencyConfig, Deck } from '../data/types';
import { bssa } from './bssa';

/** All supported agencies. Add a new agency by creating its folder and listing it here. */
export const AGENCIES: readonly AgencyConfig[] = [bssa];

export const DEFAULT_AGENCY_ID = bssa.id;

export function getAgency(id: string): AgencyConfig {
  return AGENCIES.find((a) => a.id === id) ?? bssa;
}

const deckCache = new Map<string, Deck>();

export function getDeck(agencyId: string): Deck {
  const agency = getAgency(agencyId);
  let deck = deckCache.get(agency.id);
  if (!deck) {
    deck = agency.buildDeck();
    deckCache.set(agency.id, deck);
  }
  return deck;
}
