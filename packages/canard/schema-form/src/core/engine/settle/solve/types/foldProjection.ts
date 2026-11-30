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
  /** Preallocated positional source to adopt when its first candidate is selected. */
  readonly unbound?: FieldSource;
  /** Candidate source held before selecting the interpretation. */
  readonly value: ModelValue;
}
