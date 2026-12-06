/** Work of the three order terms this unit adds over its base, recorded beside the scale table's counts. */
export interface OrderTermCounts {
  /** PublicationOrder.position calls started while CheckpointReadings observes a lifetime. */
  viewRankWalks: number;
  /** PreorderContributors position walks started from the load type binding of bindBorrowedLoadTypes. */
  loadTypePositionReads: number;
  /** Radix nodes CheckpointRadix.with allocates while a contributor version edits or seals its key directories. */
  directoryNodeCopies: number;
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
  isBindingLoadTypes?: boolean;
  isWritingDirectory?: boolean;
} = {};

/** @returns A zeroed record. */
export function createOrderTermCounts(): OrderTermCounts {
  return { viewRankWalks: 0, loadTypePositionReads: 0, directoryNodeCopies: 0, orderFinishes: 0, sameOrderFinishes: 0 };
}
