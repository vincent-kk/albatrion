import type { ReadInput } from '../../contract/types/graphInput';
import type { Graph } from './graph';

/** An argument whose supplier depends on where a climb through a recursion ends, which differs between occurrences. */
export interface RecursiveRead {
  /** Local coordinate with no supplier when the actual occurrence has too few ancestors. */
  readonly absent: number;
  /** The field the climb starts from, in this compiled template. */
  readonly host: number;
  /** The argument as it is written. Only its climb is followed while the form runs. */
  readonly read: Extract<ReadInput, { readonly climbSteps: number }>;
  /**
   * The coordinate its steps lead to, by the graph and coordinate of each place the climb can end at: a field, a position
   * cell, or the context below the root of the form.
   */
  readonly targetsByOrigin: ReadonlyMap<Graph, ReadonlyMap<number, number>>;
}
