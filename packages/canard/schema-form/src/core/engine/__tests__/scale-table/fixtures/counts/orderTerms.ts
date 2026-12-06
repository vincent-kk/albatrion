import type { DirectoryEditBound } from '../../../../settle/solve/utils/projection/candidate/rows/__tests__/fixtures/instrumentDirectoryEdit';

/** Work of the three order terms this unit adds over its base, recorded beside the scale table's counts. */
export interface OrderTermCounts {
  /** PublicationOrder.position calls started while CheckpointReadings observes a lifetime. */
  viewRankWalks: number;
  /** Previously shared bitmap nodes copied by an owning key directory editor. */
  directoryNodeCopies: number;
  /** Nodes allocated by an editor, including copies and fresh nodes. */
  directoryNodeAllocations: number;
  /** Per-editor bounds, enabled only for shared-edit measurements. */
  directoryEditBounds?: DirectoryEditBound[];
  /** Completed exact-key directory reads, including misses. */
  directoryLookups: number;
  /** Directory nodes visited by those reads. */
  directoryReadHops: number;
  /** PublicationDraft.finish calls. */
  orderFinishes: number;
  /** Those finish calls that return the predecessor's order object unchanged. */
  sameOrderFinishes: number;
}

/**
 * Measurement slot for the order terms. A test fills `current` around a scale-table measurement; the
 * probes count only while the scale table's own measurement is open too.
 */
export const orderTerms: {
  current?: OrderTermCounts;
  isReadingView?: boolean;
} = {};

/** @returns A zeroed record. */
export function createOrderTermCounts(): OrderTermCounts {
  return { viewRankWalks: 0, directoryNodeCopies: 0, directoryNodeAllocations: 0, directoryLookups: 0, directoryReadHops: 0, orderFinishes: 0, sameOrderFinishes: 0 };
}
