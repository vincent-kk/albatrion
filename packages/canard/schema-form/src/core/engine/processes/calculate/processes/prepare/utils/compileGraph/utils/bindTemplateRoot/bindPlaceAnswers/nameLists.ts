import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import { nameDecision } from './nameDecision';

/** Name what several lists of conditions ask together. The order of the lists and in them does not count. */
export const nameLists = (
  lists: readonly (readonly GateCoordinate[])[],
): string =>
  lists
    .map((list) => list.map(nameDecision).sort().join())
    .sort()
    .join(' | ');
