import type { PlaceAnswer } from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';
import { pickWay } from './pickWay';
import { readRelation } from './readRelation';

/**
 * Tell whether the first of two declarations stands to the second one in the relation that is asked for, each at the way
 * where it stands.
 * @param conditionLists - The conditions of each way.
 * @param order - The way of each list, the relation, and what the place further out decides.
 * @param holds - Tells whether a condition holds.
 * @returns False also while one of the two does not apply.
 */
export function standsInRelation(
  conditionLists: PlaceAnswer['conditionLists'],
  { ways, relation, pairs }: NonNullable<PlaceAnswer['order']>,
  holds: (gate: GateCoordinate) => boolean,
): boolean {
  const open = ways.filter((_, index) => conditionLists[index].every(holds));
  const pick = (isFirst: boolean) =>
    pickWay(
      open.filter(({ isLeft }) => isLeft === isFirst),
      pairs,
      holds,
    );
  const left = pick(true);
  const right = pick(false);
  if (!left || !right) return false;
  const found = readRelation(left.standing, right.standing, pairs, holds);
  return (
    found.authoredOrder === relation.authoredOrder &&
    found.settingOrder === relation.settingOrder &&
    found.referenceOrder === relation.referenceOrder &&
    found.besideOrder === relation.besideOrder
  );
}
