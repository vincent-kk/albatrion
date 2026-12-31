import type { OperationScope } from '../../../../structures/state/types/operationScope';

/** What one array verb did: the lists it fills directly and its result (contract `ArrayVerb`). */
export interface VerbEffect
  extends Pick<OperationScope, 'relocations' | 'addressed' | 'verbResult'> {
  /** The occurrences whose rows the edit moved, in the order they keep. */
  readonly movedOccurrences: readonly number[];
}
