import type { CompiledTemplate } from '../../../../__tests__/step-reference/compileSchema/compiledTemplate';
import type { SolveContext } from '../../../../__tests__/step-reference/solve';
import type {
  Lineage,
  Reading,
  Slot,
  Value,
  Write,
} from '../../../../__tests__/step-reference/types';

/** One raw default contribution and the selected kinds used to record it. */
export interface InitialDefaultFact extends Write {
  /** Readings of the settled form immediately before the default wrote. */
  readonly readings: ReadonlyMap<string, Reading>;
}

/** Facts captured where the reference starts its first Solve after caller input. */
export interface FirstSolveFacts {
  /** Reference declaration layout used for this exact operation. */
  readonly template: CompiledTemplate;
  /** Effective whole writes whose descendants may have stale keys. */
  readonly whole: ReadonlySet<string>;
  /** Effective payloads handed to the reference source writer. */
  readonly writes: readonly (Write & { readonly lineage: Lineage })[];
  /** Input ownership of occurrences at the Solve checkpoint. */
  readonly supplied: WeakMap<Slot, 'whole' | 'descendant'>;
  /** Caller input still available to an entering lifetime. */
  readonly callerSupplied: WeakMap<Slot, Value>;
  /** Scope and protected values available before any schema reactions. */
  readonly loadInitial: SolveContext['loadInitial'];
  /** Default contributions recorded strictly before this Solve. */
  readonly initialDefaults?: readonly InitialDefaultFact[];
  /** Lineage inherited by this caller operation. */
  readonly lineage: Lineage;
  /** Charges already held by the reference settlement. */
  readonly counts: ReadonlyMap<string, number>;
}
