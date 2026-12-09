import type { FieldPath } from './address';
import type { ModelValue } from './modelData';

/** Sparse deviations from the array positions implied by a load. */
export interface OriginalLayout {
  /** Origins in the current order of an edited array, including absent entries. */
  readonly items?: readonly ModelValue[];
  /** Nested arrays with their own edited layout, reached by typed storage tokens. */
  readonly children?: ReadonlyMap<FieldPath[number], OriginalLayout>;
}
