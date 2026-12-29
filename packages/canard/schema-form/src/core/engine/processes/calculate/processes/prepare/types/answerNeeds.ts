import type { PlaceOrder } from '../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../structures/graph/types/selection';

/** The decisions an answer is made of. */
export interface AnswerNeeds {
  /** The occurrences behind them, each once. */
  readonly consumed: readonly number[];
  /** The place of each decision among them. */
  readonly places: ReadonlyMap<GateCoordinate, number>;
}

/** What every question about the order of two declarations with the same ways needs. */
export interface OrderNeeds extends PlaceOrder {
  readonly needs: AnswerNeeds;
}
