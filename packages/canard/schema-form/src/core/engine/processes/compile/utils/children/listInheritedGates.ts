import type { BlueprintGate } from '../../../../structures/blueprint';

/**
 * List the conditions of a declaration that reach what it declares below. What the parent of the field asks of it with `controls.fields`
 * shows or hides the field and ends there: below a hidden field nothing shows anyway, and while the piece that states the condition does
 * not apply, neither answer may close what other declarations give.
 * @param gates - The conditions of the declaration.
 * @returns The list itself where it has no such condition.
 */
export const listInheritedGates = (
  gates: readonly BlueprintGate[],
): readonly BlueprintGate[] =>
  gates.some(({ isFieldsEntry }) => isFieldsEntry)
    ? gates.filter(({ isFieldsEntry }) => !isFieldsEntry)
    : gates;
