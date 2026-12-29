import type {
  PlacedRanks,
  PlacedWay,
} from '../../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../../structures/graph/types/selection';
import type { InstanceMap } from '../../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../../structures/state/types/state';
import { matchesGate } from '../../../../../../../structures/state/utils/selections/matchesGate';
import { pickWay } from '../../../../../../../structures/state/utils/selections/pickWay';

/**
 * List the way each root declaration of a template applies at a place: of those whose conditions hold, the one where it stands.
 * @param state - The mounted layout with its conditions decided.
 * @param enclosing - The instance that holds the place.
 * @param placed - What the compiled place knows.
 * @returns One way for each root declaration; the first one where none applies, whose handlers do not run.
 */
export function listOpenWays(
  state: State,
  enclosing: InstanceMap,
  { ways, pairs }: PlacedRanks,
): readonly PlacedWay[] {
  const holds = (gate: GateCoordinate) => matchesGate(state, enclosing, gate);
  return ways.map((each) => {
    if (each.length === 1) return each[0];
    const open = each.filter(({ conditions }) => conditions.every(holds));
    return pickWay(open, pairs, holds) ?? each[0];
  });
}
