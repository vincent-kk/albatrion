import type { ModelValue } from '../../../../structures/contract/types/modelData';

/**
 * What a form held when an input began, for every member the journal does not cover. `captureInputEntry` takes it and
 * `discardInput` puts it back.
 */
export interface InputEntry {
  /** The form context. */
  readonly context: unknown;
  /** The mounted form, or undefined while no operation has settled: such a form has nothing to return to. */
  readonly mounted:
    | {
        /** Occurrence count. */
        readonly length: number;
        /** The load data. */
        readonly loadData: ModelValue;
        /** Occurrences reached earlier and still without a verified result. */
        readonly pending: readonly number[];
        /** Rule fields no injection layer has looked at yet. */
        readonly ruleTouched: readonly number[];
      }
    | undefined;
}
