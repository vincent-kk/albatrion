// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BoundDeclaration } from '../../../../../types/boundDeclaration';

/**
 * Tell whether a declaration can change its route's type equation.
 * @param declaration - Bound declaration with any unconditional type anchor.
 * @returns Whether to register a typing dependency for its gate.
 */
export function hasTypeEffect(declaration: BoundDeclaration): boolean {
  const { schema, ownTypes, typeAnchor } = declaration;
  if (typeof schema !== 'object') return false;
  if (schema.type !== undefined) return true;
  return (
    ownTypes !== undefined &&
    (typeAnchor?.some(
      (type) =>
        !ownTypes.includes(type) &&
        (type !== 'integer' || !ownTypes.includes('number')),
    ) ??
      true)
  );
}
