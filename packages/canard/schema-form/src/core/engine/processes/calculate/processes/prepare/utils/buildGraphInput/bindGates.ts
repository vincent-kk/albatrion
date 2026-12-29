import type { BlueprintGate } from '../../../../../../structures/blueprint';
import type { BoundDeclaration } from '../../../../structures/contract/types/graphInput';

/**
 * Write the answers of a place into the conditions of a declaration at the root of a template. A condition around the
 * template gives way to the one answer for all of them.
 * @param gates - The conditions of the declaration.
 * @param bound - The answers. Those for the own conditions leave out an `active` written as `true`, which is no question.
 * @returns The conditions the children of the declaration inherit.
 */
export function bindGates(
  gates: readonly BlueprintGate[],
  { around, own: answers }: Omit<BoundDeclaration, 'layoutPlace'>,
): readonly BlueprintGate[] {
  const own = gates.filter(({ hostEdges }) => hostEdges.length === 0);
  const bound = answers
    ? own
        .filter((gate) => !isAlwaysOn(gate))
        .map(({ isNegated, ...gate }, at) => ({
          ...gate,
          schemaPath: gate.schemaPath + (isNegated ? '!' : ''),
          answer: answers[at],
        }))
    : own;
  return around ? [around, ...bound] : bound;
}

/** Tell an `active` written as `true`, which decides nothing. */
const isAlwaysOn = (gate: BlueprintGate): boolean =>
  gate.kind === 'active' &&
  gate.condition === true &&
  !gate.isNegated &&
  !gate.appliesWhen;
