import type {
  ConditionalWay,
  PlaceWays,
} from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { State } from '../../types/state';
import { matchesGate } from './matchesGate';
import { pickWay } from './pickWay';
import { readStandingAt } from './readStandingAt';

/**
 * List the way each root declaration of a template applies at a place: of those whose conditions hold, the one where it stands.
 * @param state - The mounted layout with its conditions decided.
 * @param enclosing - The instance that holds the place.
 * @param placed - What the compiled place knows.
 * @returns One way for each root declaration; the first one where none applies, whose handlers do not run.
 */
export function listOpenWays<Way extends ConditionalWay>(
  state: State,
  enclosing: InstanceMap,
  { ways, order }: PlaceWays<Way>,
): readonly Way[] {
  const holds = (gate: GateCoordinate) => matchesGate(state, enclosing, gate);
  const read = (occurrence: number) =>
    readStandingAt(state, enclosing, occurrence);
  return ways.map((each) => {
    if (each.length === 1) return each[0];
    const open = each.filter(({ conditions }) => conditions.every(holds));
    return pickWay(open, order, read) ?? each[0];
  });
}
