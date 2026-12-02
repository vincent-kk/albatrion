import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../../blueprint';

/** The authored suffix of a field-addressed active clause on the immediate parent. */
const FIELD_GATE_SUFFIX = /\/controls\/fields\/\d+\/controls\/active$/;

/** The authored suffix below the fragment that owns an active or if gate. */
const GATE_LOCATION_SUFFIX = /\/controls\/active$|\/if$/;

/**
 * Attribute admission to a field gate or to a fragment that supplies the place.
 * @param selected - Eligible contributions in authored order
 * @returns The authored location of a gate that admits this place, if needed
 */
export function readAdmissionGate(
  selected: readonly PropertyDeclaration[],
): string | undefined {
  let fragmentGate: string | undefined;
  let hasUngatedDeclaration = false;
  for (let index = selected.length - 1; index >= 0; index--) {
    const declaration = selected[index];
    if (declaration.role !== 'declaration') continue;
    let enclosing: string | undefined;
    for (
      let gateIndex = declaration.gates.length - 1;
      gateIndex >= 0;
      gateIndex--
    ) {
      const { kind, hostEdges, schemaPath } = declaration.gates[gateIndex];
      if (kind === 'active') {
        if (hostEdges.length === 0) {
          if (!declaration.isDeclaredInFragment) return schemaPath;
          enclosing ??= schemaPath;
          continue;
        }
        if (hostEdges.length === 1 && FIELD_GATE_SUFFIX.test(schemaPath))
          return schemaPath;
      }
      const owner = schemaPath.replace(GATE_LOCATION_SUFFIX, '');
      if (
        declaration.schemaPath === owner ||
        isDescendantPath(declaration.schemaPath, owner)
      )
        enclosing ??= schemaPath;
    }
    if (enclosing === undefined) hasUngatedDeclaration = true;
    else fragmentGate ??= enclosing;
  }
  return hasUngatedDeclaration ? undefined : fragmentGate;
}
