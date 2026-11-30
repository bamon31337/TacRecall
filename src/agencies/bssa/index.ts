import raw from './signals_codes.json';
import { buildDeckFromSources, itemId, type DeckOverrides } from '../../data/buildDeck';
import type { AgencyConfig, Category } from '../../data/types';

const AGENCY_ID = 'bssa';

const categories: Category[] = [
  { id: 'sig-priority', name: 'Priority & Emergency Traffic', kind: 'signal' },
  { id: 'sig-status', name: 'Unit Status & Movement', kind: 'signal' },
  { id: 'sig-contact', name: 'Contact & Communication', kind: 'signal' },
  { id: 'sig-records', name: 'Records, Warrants & Checks', kind: 'signal' },
  { id: 'sig-assistance', name: 'Assistance & Resources', kind: 'signal' },
  { id: 'sig-duty', name: 'Assignments & Details', kind: 'signal' },
  { id: 'code-traffic', name: 'Traffic & Vehicles', kind: 'code' },
  { id: 'code-violent', name: 'Violent & Weapons Crimes', kind: 'code' },
  { id: 'code-property', name: 'Property Crimes', kind: 'code' },
  { id: 'code-emergency', name: 'Fires & Disasters', kind: 'code' },
  { id: 'code-persons', name: 'People & Complaints', kind: 'code' },
];

// Files are named `<kind>-<number>.webp` (for example `signal-7A.webp`); see scripts/optimize-images.mjs.
const imageUrls = import.meta.glob<string>('./images/*.webp', { eager: true, query: '?url', import: 'default' });
const imageByName = new Map(
  Object.entries(imageUrls).map(([path, url]) => [path.slice('./images/'.length, -'.webp'.length).toLowerCase(), url]),
);

const byBase = (map: Record<string, number[]>): Record<number, string> => {
  const out: Record<number, string> = {};
  for (const [cat, bases] of Object.entries(map)) for (const b of bases) out[b] = cat;
  return out;
};

const overrides: DeckOverrides = {
  categories,
  categoryByBase: {
    signal: byBase({
      'sig-priority': [27, 67, 99],
      'sig-status': [23, 25, 33, 35, 37, 39, 43, 61, 85],
      'sig-contact': [1, 3, 5, 17, 19, 41, 45, 51, 71],
      'sig-records': [7, 11, 15, 47, 59],
      'sig-assistance': [29, 31, 49, 65],
      'sig-duty': [9, 13, 21, 53, 55, 57, 63, 69, 91],
    }),
    code: byBase({
      'code-traffic': [2, 4, 56, 62, 68, 80, 82, 86],
      'code-violent': [8, 26, 32, 40, 44, 48, 50, 52, 54],
      'code-property': [12, 14, 30, 36, 64, 78, 84],
      'code-emergency': [6, 22, 28, 70, 74, 88, 90],
      'code-persons': [10, 16, 18, 20, 24, 34, 38, 42, 46, 58, 60, 66, 72, 76],
    }),
  },
  categoryOrder: [
    'sig-status',
    'code-traffic',
    'sig-priority',
    'code-violent',
    'sig-contact',
    'code-property',
    'sig-records',
    'code-emergency',
    'sig-assistance',
    'code-persons',
    'sig-duty',
  ],
  confusableGroups: [
    [
      { kind: 'signal', number: '7' },
      { kind: 'signal', number: '7A' },
      { kind: 'signal', number: '11' },
      { kind: 'signal', number: '11A' },
    ],
    [
      { kind: 'signal', number: '33' },
      { kind: 'signal', number: '35' },
      { kind: 'signal', number: '37' },
    ],
    [
      { kind: 'signal', number: '17' },
      { kind: 'signal', number: '19' },
    ],
    [
      { kind: 'signal', number: '27' },
      { kind: 'signal', number: '67' },
    ],
    [
      { kind: 'code', number: '2' },
      { kind: 'code', number: '4' },
    ],
    [
      { kind: 'code', number: '2A' },
      { kind: 'code', number: '4A' },
    ],
    [
      { kind: 'code', number: '82' },
      { kind: 'code', number: '82A' },
      { kind: 'code', number: '80' },
    ],
  ],
  lessons: [
    {
      id: 'odd-even',
      title: 'Odd = Signal, Even = Code',
      body: [
        'Every BSSA signal is an odd number (1, 3, 5 ... 99).',
        'Every BSSA code is an even number (2, 4, 6 ... 90).',
        'Signals are mostly about you and your unit: status, contacts, checks, and resources.',
        'Codes are mostly about the call: the type of incident you are sent to.',
        'If you ever blank on whether something is a signal or a code, the number itself tells you.',
      ],
    },
    {
      id: 'letters',
      title: 'Letters are variants',
      body: [
        'A letter after the number is a variant of the base meaning.',
        'Code 28 is Fire. 28A Vehicle fire, 28B Structure fire, 28C Person possibly inside, 28D Explosion.',
        '"A" is often the "in progress" or closely related version: 12 Burglary, 12A Burglary in progress.',
        'Learn the base first, then attach the variants to it.',
      ],
      relatedItemIds: [
        ...Object.keys(raw.signals).filter((n) => /[A-Z]$/i.test(n)).map((n) => itemId(AGENCY_ID, 'signal', n)),
        ...Object.keys(raw.codes).filter((n) => /[A-Z]$/i.test(n)).map((n) => itemId(AGENCY_ID, 'code', n)),
      ],
    },
    {
      id: 'mental',
      title: 'Watch out: "Mental" appears twice',
      body: [
        'Signal 53 and Code 76 both mean "Mental".',
        'Use the odd/even rule: 53 is odd, so it is the signal; 76 is even, so it is the code.',
      ],
      relatedItemIds: [`${AGENCY_ID}:signal:53`, `${AGENCY_ID}:code:76`],
    },
  ],
};

export const bssa: AgencyConfig = {
  id: AGENCY_ID,
  shortName: 'BSSA',
  fullName: 'Buckeye State Sheriffs Association',
  state: 'OH',
  kindLabels: {
    signal: { singular: 'Signal', plural: 'Signals' },
    code: { singular: 'Code', plural: 'Codes' },
  },
  buildDeck: () =>
    buildDeckFromSources(
      AGENCY_ID,
      [
        { kind: 'signal', entries: raw.signals },
        { kind: 'code', entries: raw.codes },
      ],
      overrides,
    ),
  imageFor: (item) => imageByName.get(`${item.kind}-${item.number}`.toLowerCase()),
};
