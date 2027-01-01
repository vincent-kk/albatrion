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
        /** Number of the last operation. */
        readonly operation: number;
        /** Occurrence count. */
        readonly length: number;
        /** The load data. */
        readonly loadData: ModelValue;
        /** Whether the form was given data. */
        readonly hasReceivedData: boolean;
        /** Rules that threw and run again in the next operation. */
        readonly pendingRules: readonly number[];
        /** Number of live fields. */
        readonly liveCount: number;
      }
    | undefined;
}
