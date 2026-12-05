/** One evaluation of a virtual group's `derived`, shared by the group's members within one Solve. */
export interface TupleEvaluation {
  /** Argument values the expression received. */
  readonly inputs: readonly unknown[];
  /** The returned value, or the thrown cause when `didThrow` is true. */
  readonly result: unknown;
  /** Whether the expression threw instead of returning. */
  readonly didThrow: boolean;
}
