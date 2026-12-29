import type {
  OrderPair,
  PossibleRelation,
} from '../../../graph/types/graphAdmission';
import type { Relation, RootStanding } from '../../../graph/types/relation';
import type { GateCoordinate } from '../../../graph/types/selection';
import { listRelations } from '../../../graph/utils/relations/listRelations';
import { relateBelow } from '../../../graph/utils/relations/relateBelow';

/**
 * Read how two declarations of a template stand to each other at its place.
 * @param one - Where the first one stands.
 * @param other - Where the second one stands.
 * @param pairs - The root declarations that do not simply stand in their order.
 * @param holds - Tells whether a condition holds.
 */
export function readRelation(
  one: RootStanding,
  other: RootStanding,
  pairs: readonly OrderPair[],
  holds: (gate: GateCoordinate) => boolean,
): Relation {
  const possible: readonly PossibleRelation[] = listRelations(
    pairs,
    one.root,
    other.root,
  );
  const { relation } = possible.find(({ gate }) => !gate || holds(gate))!;
  return relateBelow(relation, one, other);
}
