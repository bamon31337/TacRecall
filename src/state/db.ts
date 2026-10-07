import Dexie, { type Table } from 'dexie';
import type { CardRecord, ReviewRecord } from '../srs/types';

export interface MnemonicRecord {
  itemId: string;
  agencyId: string;
  text: string;
  updatedAt: Date;
}

export interface SettingRecord {
  key: string;
  value: unknown;
}

export class TacRecallDB extends Dexie {
  cards!: Table<CardRecord, string>;
  reviews!: Table<ReviewRecord, number>;
  mnemonics!: Table<MnemonicRecord, string>;
  settings!: Table<SettingRecord, string>;

  constructor(name = 'tacrecall') {
    super(name);
    this.version(1).stores({
      cards: 'id, agencyId, itemId',
      reviews: '++id, agencyId, cardId, at',
      mnemonics: 'itemId, agencyId',
      settings: 'key',
    });
  }
}

export const db = new TacRecallDB();
