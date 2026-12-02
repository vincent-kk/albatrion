import type { PropertyDeclaration } from '../../../types/node';

/**
 * Prove a terminal vote from gates shared by every declaration that admits the field.
 * @param declarations - Authored shapes and overlays at this template
 * @returns Whether the field always has a terminal vote and has no possible branch vote
 */
export function isTerminalByDeclaration(
  declarations: readonly PropertyDeclaration[],
): boolean {
  const eligible = declarations.filter(
    ({ isValidationOnly }) => !isValidationOnly,
  );
  if (eligible.some(({ strategyVote }) => strategyVote === 'branch'))
    return false;
  const admitting = eligible.filter(({ role }) => role === 'declaration');
  return (
    admitting.length > 0 &&
    eligible.some(
      (declaration) =>
        declaration.context === 'conjunction' &&
        declaration.strategyVote === 'terminal' &&
        admitting.every((shape) =>
          declaration.gates.every((gate) => shape.gates.includes(gate)),
        ),
    )
  );
}
