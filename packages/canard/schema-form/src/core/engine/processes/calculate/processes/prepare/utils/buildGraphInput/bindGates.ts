import type { BlueprintGate } from '../../../../../../structures/blueprint';
import type {
  BoundDeclaration,
  ContributionInput,
} from '../../../../structures/contract/types/graphInput';
import { isUnconditional } from '../../../../../../structures/blueprint';

/**
 * Write the answers of a place into the conditions of a declaration at the root of a template. A condition around the
 * template gives way to the one answer for all of them.
 * @param contribution - The declaration, bound with its own conditions (`buildGates`).
 * @param bound - The answers.
 * @returns The conditions the children of the declaration inherit.
 */
export function bindGates(
  { authored: { declaration }, gates }: ContributionInput,
  { around, own }: BoundDeclaration,
): readonly BlueprintGate[] {
  // `buildGates` binds the conditions that are left here, one for one.
  const kept = declaration.gates.filter((gate) => !isUnconditional(gate));
  const bound = kept.flatMap((gate, at): readonly BlueprintGate[] => {
    if (gate.hostEdges.length > 0) return [];
    const answer = own?.get(gates[at]);
    if (!answer) return [gate];
    const { isNegated, schemaPath, ...rest } = gate;
    return [
      { ...rest, schemaPath: schemaPath + (isNegated ? '!' : ''), answer },
    ];
  });
  return around ? [around, ...bound] : bound;
}
