import type { GateCoordinate } from '../../../structures/graph/types/selection';

/** The decisions an answer is made of. */
export interface AnswerNeeds {
  /** The occurrences behind them, each once. */
  readonly consumedOccurrences: readonly number[];
  /** The place of each decision among them. */
  readonly places: ReadonlyMap<GateCoordinate, number>;
}
