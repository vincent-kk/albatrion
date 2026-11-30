import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintGate, PropertyDeclaration } from '../../../../blueprint';
import type { FieldSource } from '../../../types/sourceState';
import type { FormulaOrigin } from '../../types/arrayProjection';
import type { RecursiveDemand } from '../../types/recursiveDemand';

/** The authored location suffix of an `active`, `fields` or `if` condition below the fragment that owns it. */
const GATE_LOCATION_SUFFIX = /(?:\/controls\/fields\/\d+)?\/controls\/active$|\/if$/;

/**
 * Whether a gate is authored in the declaration's own fragment chain rather than inherited from a referring holder.
 * @param declaration - Selected structural declaration of the deferred field
 * @param gate - One of its enclosing conditions
 * @returns True when the gate's owning fragment encloses or is the declaration
 */
const isOwnGate = (
  declaration: PropertyDeclaration,
  gate: BlueprintGate,
): boolean => {
  const owner = gate.schemaPath.replace(GATE_LOCATION_SUFFIX, '');
  return (
    declaration.schemaPath === owner ||
    isDescendantPath(declaration.schemaPath, owner)
  );
};

/**
 * Identify why a deferred live shape needs one additional recursive occurrence.
 * A condition inherited from the holder that refers to the recursive template admits only that holder's
 * occurrence; it demands no deeper level, so an ungated recursion grows only from supplied input.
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
        declaration.role === 'declaration' &&
        declaration.gates.some((gate) => isOwnGate(declaration, gate)),
    );
  const declaration =
    origin?.declaration ??
    granting?.gates.filter((gate) => isOwnGate(granting, gate)).at(-1)
      ?.schemaPath;
  return declaration === undefined
    ? undefined
    : { declaration, path: source.path, ownerSlot };
};
