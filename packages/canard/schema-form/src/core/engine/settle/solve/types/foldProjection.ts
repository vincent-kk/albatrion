import type { ModelValue } from '../../types/modelData';

/** Source read by every item candidate until the next complete fold selection. */
export interface FoldProjection {
  /** Owner slot and array position. */
  readonly position: string;
  /** Installed candidate when one owns the raw source. */
  readonly slot?: string;
  /** Candidate source held before selecting the interpretation. */
  readonly value: ModelValue;
}
