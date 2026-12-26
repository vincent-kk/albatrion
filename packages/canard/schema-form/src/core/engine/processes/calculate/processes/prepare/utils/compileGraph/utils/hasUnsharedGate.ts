import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import { readGateAncestor } from './readGateAncestor';

/**
 * Tell whether a declaration applies under a condition that the field's ancestors do not hold as their own. The field
 * then can be hidden while its parent shows, so its liveness does not follow from theirs.
 * @param unit - The field's compilation unit.
 * @param parent - Its parent in the unit, before the field has an occurrence.
 * @param contribution - Its single declaration.
 * @returns Whether any inherited condition differs from that of the ancestor it is written on.
 */
export function hasUnsharedGate(
  unit: CompileUnit,
  parent: number,
  contribution: ContributionInput,
): boolean {
  return contribution.gates.some(
    ({ host: { climbSteps }, schemaPath }) =>
      climbSteps > 0 &&
      readGateAncestor(unit, parent, climbSteps)?.schemaPath !== schemaPath,
  );
}
