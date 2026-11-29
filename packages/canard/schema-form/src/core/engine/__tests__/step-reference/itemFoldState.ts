import type { Slot } from './types';

/** Retained sources for one item fold, apart from its live instance identity. */
export interface ItemFoldSource {
  /** Before-interpretation value of this candidate. */
  raw: Slot['raw'];
  /** Authored child sources of this candidate. */
  children: Slot['children'];
  /** Repeated or fixed length when this candidate is an array. */
  itemCount?: Slot['itemCount'];
}

/** Per-position sources of its independent candidate occurrences. */
export interface ItemFoldState {
  /** Kind group owning the position in the latest Solve. */
  key: string;
  /** Inactive candidate values, keyed by the kind fold. */
  retained: Map<string, ItemFoldSource>;
  /** Snapshot preceding the first source write since the last Solve. */
  beforeWrite?: ItemFoldSource;
}

/** A source slot with selected fold state when several candidate templates exist. */
export interface FoldedSlot extends Slot {
  /** Source partitions for this array position. */
  itemFold?: ItemFoldState;
}
