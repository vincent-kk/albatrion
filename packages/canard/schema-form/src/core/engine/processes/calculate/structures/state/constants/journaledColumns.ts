import type { OccurrenceTable } from '../types/occurrenceTable';

/** The columns of the occurrence table a rollback restores, each with its bit in `savedColumns`. */
export const JOURNALED_COLUMNS = {
  kind: 1 << 0,
  stored: 1 << 1,
  solved: 1 << 2,
  live: 1 << 3,
  markedAt: 1 << 4,
  items: 1 << 5,
  members: 1 << 6,
  chain: 1 << 7,
  key: 1 << 8,
  injectKey: 1 << 9,
  heldAt: 1 << 10,
  original: 1 << 11,
  pos: 1 << 12,
  unplaced: 1 << 13,
  ownRows: 1 << 14,
  published: 1 << 15,
  contentTemplate: 1 << 16,
  contentLocal: 1 << 17,
  contentMap: 1 << 18,
} as const satisfies Partial<Record<keyof OccurrenceTable, number>>;

/** A column whose writes are journaled. */
export type JournaledColumn = keyof typeof JOURNALED_COLUMNS;
