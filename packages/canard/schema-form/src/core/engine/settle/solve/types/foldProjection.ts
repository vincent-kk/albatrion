import type { ModelValue } from '../../types/modelData';
import type { FieldSource } from '../../types/sourceState';

/** Source read by every item candidate until the next complete fold selection. */
export interface FoldProjection {
  /** Owner slot and array position. */
  readonly position: string;
  /** Slot marked current in the installed instance tree. */
  readonly current?: string;
  /** Fold providing the projected source in the current calculation. */
  readonly slot?: string;
  /** Supplied source to install in the fold this completed solution selects. */
  readonly pendingInput?: FieldSource;
  /**
   * Slot the position is projected in before any condition of the calculation is decided: `slot`,
   * else the pending input's slot, else the first authored fold's. A layout binds the position's
   * equations to this slot, so a solution that ends in another slot repeats the layout there.
   */
  readonly initialSlot: string;
  /** Candidate source held before selecting the interpretation. */
  readonly value: ModelValue;
}
