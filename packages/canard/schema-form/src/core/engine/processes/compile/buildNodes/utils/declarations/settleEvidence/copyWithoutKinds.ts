import {
  copyDeclarationEvidence,
  type PropertyDeclaration,
} from '../../../../../../structures/blueprint';

/**
 * Copy a declaration for a node that has none of the kinds which its structure or its literals imply.
 * @param declaration - The declaration, before a node publishes it.
 * @returns A declaration that says everything else the same; its kinds are absent (`PropertyDeclaration.ownTypes`).
 */
export function copyWithoutKinds(
  declaration: PropertyDeclaration,
): PropertyDeclaration {
  const copy = { ...declaration };
  copyDeclarationEvidence(declaration, copy, { hasKinds: false });
  return copy;
}
