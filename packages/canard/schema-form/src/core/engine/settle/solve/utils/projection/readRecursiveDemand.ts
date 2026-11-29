import type { PropertyDeclaration } from '../../../../blueprint';
import type { FieldSource } from '../../../types/sourceState';
import type { FormulaOrigin } from '../../types/arrayProjection';
import type { RecursiveDemand } from '../../types/recursiveDemand';

/**
 * Identify why a deferred live shape needs one additional recursive occurrence.
 * @param source - Addressed source with a nearest enclosing binding
 * @param selected - Authored declarations currently admitting this field
 * @param origin - Formula proposal when it supplies the field's current shape
 * @returns A lineage demand if selection or a formula, rather than supplied input, creates the shape
 */
export const readRecursiveDemand = (
  source: FieldSource,
  selected: readonly PropertyDeclaration[],
  origin: FormulaOrigin | undefined,
): RecursiveDemand | undefined => {
  const ownerSlot = source.parentSlot;
  if (ownerSlot === undefined) return undefined;
  const granting = [...selected]
    .reverse()
    .find(
      (declaration) =>
        declaration.role === 'declaration' && declaration.gates.length > 0,
    );
  const declaration = origin?.declaration ?? granting?.gates.at(-1)?.schemaPath;
  return declaration === undefined
    ? undefined
    : { declaration, path: source.path, ownerSlot };
};
