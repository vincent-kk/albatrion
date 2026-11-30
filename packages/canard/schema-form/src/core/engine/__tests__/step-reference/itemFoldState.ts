import type { Slot } from './types';

/** Sources and the lifetime that last owned them in this item fold. */
export type ItemFoldSource = Pick<
  Slot,
  'instance' | 'raw' | 'children' | 'itemCount' | 'itemChildren' | 'objectSource'
>;

/** Per-position sources of its independent candidate occurrences. */
interface ItemFoldState {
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
