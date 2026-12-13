// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BoundDeclaration } from '../../../../../../types/boundDeclaration';
import { compareDeclarations } from '../../selection/compareDeclarations';

/**
 * Combine paths to one declaration without changing its authored precedence.
 * @param lists - Declarations bound at the same concrete address
 * @returns Unique contributions in authored order
 */
export function mergeBoundDeclarations(
  lists: readonly (readonly BoundDeclaration[])[],
): BoundDeclaration[] {
  const declarations = new Map<string, BoundDeclaration>();
  for (const list of lists)
    for (const declaration of list) {
      const key = JSON.stringify([
        declaration.id,
        declaration.schemaPath,
        declaration.controlHost,
      ]);
      if (!declarations.has(key)) declarations.set(key, declaration);
    }
  return [...declarations.values()].sort(compareDeclarations);
}
