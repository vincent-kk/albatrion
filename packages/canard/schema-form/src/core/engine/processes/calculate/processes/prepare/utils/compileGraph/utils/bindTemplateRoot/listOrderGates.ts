import type { OrderPair } from '../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../structures/graph/types/selection';

/** List the conditions that tell how some root declarations stand to each other. */
export const listOrderGates = (
  pairs: readonly OrderPair[],
): readonly GateCoordinate[] =>
  pairs.flatMap(({ relations }) => relations.flatMap(({ gate }) => gate ?? []));
