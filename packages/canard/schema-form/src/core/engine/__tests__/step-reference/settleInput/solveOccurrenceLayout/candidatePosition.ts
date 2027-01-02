import type { Reading, Slot } from '../../types';

/** Operation-local candidate sources for one aligned occurrence. */
export interface CandidatePosition {
  /** Last field type to own the aligned occurrence, if any. */
  original: Reading['nodeType'] | undefined;
  /** Stable coordinate for counting repeated changes of selection. */
  anchor: number;
  /** Working candidates displaced during this settlement. */
  displaced: Map<Reading['nodeType'] | undefined, Slot>;
}
