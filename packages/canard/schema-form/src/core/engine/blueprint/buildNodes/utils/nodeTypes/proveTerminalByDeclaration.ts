import type { BlueprintNode, PropertyDeclaration } from '../../../types/node';

/**
 * Prove a terminal vote from gates shared by every declaration that admits the field.
 * @param declarations - Authored shapes and overlays at this template
 * @returns Proof valid in any layout or only when the template is the sole layout
 */
export function proveTerminalByDeclaration(
  declarations: readonly PropertyDeclaration[],
): BlueprintNode['terminalDeclarationProof'] {
  const eligible = declarations.filter(
    ({ isValidationOnly, context, role }) =>
      !isValidationOnly &&
      (context === 'conjunction' || role === 'declaration'),
  );
  if (eligible.some(({ strategyVote }) => strategyVote === 'branch'))
    return undefined;
  const admitting = eligible.filter(({ role }) => role === 'declaration');
  if (
    admitting.length > 0 &&
    eligible.some(
      (declaration) =>
        declaration.context === 'conjunction' &&
        declaration.strategyVote === 'terminal' &&
        admitting.every((shape) =>
          declaration.gates.every((gate) => shape.gates.includes(gate)),
        ),
    )
  )
    return 'conjunction';
  return admitting.length === 1 && admitting[0].strategyVote === 'terminal'
    ? 'sole'
    : undefined;
}
