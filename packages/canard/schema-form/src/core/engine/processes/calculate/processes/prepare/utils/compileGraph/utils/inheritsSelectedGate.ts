import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import { CONDITION_ANSWER_KEY } from '../../../constants/gateCondition';
import type { CompileUnit } from '../../../types/compileUnit';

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
  return contribution.gates.some(({ host: { climbSteps }, condition }) =>
    CONDITION_ANSWER_KEY in condition
      ? !condition.isImplied
      : climbSteps > 0 && isSelectedAncestor(unit, parent, climbSteps),
  );
}
/** Tell whether a selection chooses the declarations of the ancestor some steps above a field. A condition further out than
 * the root of a template is an answer of its place, so the ancestor is in the unit. */
function isSelectedAncestor(
  { graph, selectionCandidates }: CompileUnit,
  parent: number,
  steps: number,
): boolean {
  let ancestor = parent;
  for (let step = 1; step < steps; step++) ancestor = graph.parent[ancestor];
  return selectionCandidates?.has(graph.slot[ancestor]) === true;
}
