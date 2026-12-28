import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';

/** Name a decision with the polarity asked for. */
export const nameDecision = ({ occurrence, negated }: GateCoordinate): string =>
  occurrence + (negated ? '!' : '@');
