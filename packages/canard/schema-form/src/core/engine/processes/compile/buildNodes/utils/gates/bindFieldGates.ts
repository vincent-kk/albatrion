import { type PropertyDeclaration, copyDeclarationEvidence } from '../../../../../structures/blueprint';
import { collectFieldActiveGates } from './collectFieldActiveGates';

/**
 * Bind the conditions a declaration states for single children (`controls.fields`) to the conditions it stands under itself. Every copy of a
 * declaration under other conditions needs it, or its children wait for conditions of another place.
 * @param declaration - The declaration with its own conditions.
 * @returns A copy with these conditions; the same declaration where it states none.
 */
export function bindFieldGates(
  declaration: PropertyDeclaration,
): PropertyDeclaration {
  const childActiveGates = collectFieldActiveGates(declaration);
  if (!childActiveGates) return declaration;
  const bound = { ...declaration, childActiveGates };
  copyDeclarationEvidence(declaration, bound);
  return bound;
}
