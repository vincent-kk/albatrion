import type { DerivedResult } from '../../../types/derivedResult';

/** The frozen schedule retains each loop's direct values between adjacent layouts. */
export interface CompletedLoop {
  readonly topology: readonly unknown[];
  readonly inputs: readonly unknown[];
  readonly registers: readonly {
    readonly decision?: boolean;
    readonly computed?: DerivedResult;
  }[];
}

/** The general evaluator's earlier and current completed loops. */
export interface LayoutLoops {
  readonly previous: readonly CompletedLoop[];
  readonly completed: CompletedLoop[];
}
