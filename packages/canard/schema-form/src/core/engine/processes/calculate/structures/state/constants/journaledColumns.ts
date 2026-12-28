import type { OccurrenceTable } from '../types/occurrenceTable';

/** The columns of the occurrence table a rollback restores, each with its bit in `savedColumns`. */
export const JOURNALED_COLUMNS = {
  template: 1 << 0,
  local: 1 << 1,
  instanceMap: 1 << 2,
  rank: 1 << 3,
  selectionAt: 1 << 4,
  placeChild: 1 << 5,
  installValue: 1 << 6,
  readAccepted: 1 << 7,
  acceptAt: 1 << 8,
  formulaAt: 1 << 9,
  kind: 1 << 10,
  stored: 1 << 11,
  solved: 1 << 12,
  live: 1 << 13,
  markedAt: 1 << 14,
  items: 1 << 15,
  members: 1 << 16,
  chain: 1 << 17,
  key: 1 << 18,
  injectKey: 1 << 19,
  heldAt: 1 << 20,
  original: 1 << 21,
  pos: 1 << 22,
  unplaced: 1 << 23,
  ownRows: 1 << 24,
  published: 1 << 25,
  contentTemplate: 1 << 26,
  contentLocal: 1 << 27,
  contentMap: 1 << 28,
} as const satisfies Partial<Record<keyof OccurrenceTable, number>>;

/** A column whose writes are journaled. */
export type JournaledColumn = keyof typeof JOURNALED_COLUMNS;
