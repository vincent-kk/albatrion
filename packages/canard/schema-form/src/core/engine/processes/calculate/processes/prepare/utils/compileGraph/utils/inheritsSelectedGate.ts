import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { CONDITION_ANSWER_KEY } from '../../../constants/gateCondition';

/**
 * Tell whether a declaration inherits a condition written on an ancestor whose declarations a selection chooses. The
 * field can then be hidden while that ancestor shows, so its liveness does not follow from the ancestor's. A wrong yes
 * only makes the address choose among declarations it always has; a wrong no shows a field no declaration offers.
 * @param unit - The field's compilation unit.
 * @param parent - Its parent in the unit, before the field has an occurrence.
 * @param contribution - Its single declaration.
 * @returns Whether any condition of the declaration stands on such an ancestor.
 */
export function inheritsSelectedGate(
  unit: CompileUnit,
  parent: number,
  contribution: ContributionInput,
): boolean {
  return contribution.gates.some(
    ({ host: { climbSteps }, condition }) =>
      CONDITION_ANSWER_KEY in condition ||
      (climbSteps > 0 && isSelectedAncestor(unit, parent, climbSteps)),
  );
}
/** Tell whether a selection chooses the declarations of the ancestor some steps above a field. */
function isSelectedAncestor(
  unit: CompileUnit,
  parent: number,
  steps: number,
): boolean {
  if (parent < 0)
    return (
      unit.parent !== null && isSelectedAncestor(unit.parent, unit.array, steps)
    );
  if (steps > 1)
    return isSelectedAncestor(unit, unit.graph.parent[parent], steps - 1);
  if (parent === 0 && unit.isPropertyRegion)
    return unit.isBelowSelection === true;
  return unit.selectionCandidates?.has(unit.graph.slot[parent]) === true;
}
