// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { PropertyDeclaration } from '../../../../../../../blueprint/index';
import type { FieldSource } from '../../../../../../types/sourceState';
import type { FormulaOrigin } from '../../../../../types/arrayProjection';
import type { RecursiveDemand } from '../../../../../types/recursiveDemand';
import { readAdmissionGate } from './utils/readAdmissionGate';

/**
 * Identify why a deferred live shape needs one additional recursive occurrence.
 * A condition inherited from the holder that refers to the recursive template admits only that holder's
 * occurrence; it demands no deeper level, so an ungated recursion grows only from supplied input.
 * @param source - Addressed source with a nearest enclosing binding
 * @param selected - Eligible declarations from the field's solved projection
 * @param origin - Formula proposal when it supplies the field's current shape
 * @param enclosing - Authored contributions at the enclosing field.
 * @returns A lineage demand if selection or a formula, rather than supplied input, creates the shape
 */
export const readRecursiveDemand = (
  source: FieldSource,
  selected: readonly PropertyDeclaration[],
  origin: FormulaOrigin | undefined,
  enclosing: readonly PropertyDeclaration[] | undefined,
): RecursiveDemand | undefined => {
  const ownerSlot = source.parentSlot;
  if (ownerSlot === undefined) return undefined;
  const gate = origin ? undefined : readAdmissionGate(selected, enclosing);
  const declaration = origin?.declaration ?? gate?.schemaPath;
  return declaration === undefined
    ? undefined
    : {
        declaration,
        order: origin?.order ?? gate?.order ?? [],
        path: source.path,
        ownerSlot,
      };
};
