// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { PropertyDeclaration } from '../../../../../../../../blueprint/index';
import { isFieldsActivePath } from '../../selection/isFieldsActivePath';

/** The authored suffix below the fragment that owns an active or if gate. */
const GATE_LOCATION_SUFFIX = /\/controls\/active$|\/if$/;

/** Authored address and rank of a gate that admits a place. */
interface AdmissionGate {
  /** Authored gate pointer. */
  schemaPath: string;
  /** Canonical order of the declaring contribution. */
  order: readonly number[];
}

/**
 * Attribute admission to a field gate or to a fragment that supplies the place.
 * @param selected - Eligible contributions in authored order
 * @param enclosing - Contributions that author controls bound at their children.
 * @returns The authored location of a gate that admits this place, if needed
 */
export function readAdmissionGate(
  selected: readonly PropertyDeclaration[],
  enclosing: readonly PropertyDeclaration[] = [],
): AdmissionGate | undefined {
  let fragmentGate: AdmissionGate | undefined;
  let hasUngatedDeclaration = false;
  for (let index = selected.length - 1; index >= 0; index--) {
    const declaration = selected[index];
    if (declaration.role !== 'declaration') continue;
    let fragment: AdmissionGate | undefined;
    for (
      let gateIndex = declaration.gates.length - 1;
      gateIndex >= 0;
      gateIndex--
    ) {
      const { kind, hostEdges, schemaPath } = declaration.gates[gateIndex];
      if (kind === 'active') {
        if (hostEdges.length === 0) {
          if (!declaration.isDeclaredInFragment)
            return { schemaPath, order: declaration.order };
          fragment ??= { schemaPath, order: declaration.order };
          continue;
        }
        if (hostEdges.length === 1 && isFieldsActivePath(schemaPath)) {
          const authored = enclosing.find(({ childActiveGates }) =>
            childActiveGates?.some((gate) => gate?.schemaPath === schemaPath),
          );
          return { schemaPath, order: authored?.order ?? declaration.order };
        }
      }
      const owner = schemaPath.replace(GATE_LOCATION_SUFFIX, '');
      if (
        declaration.schemaPath === owner ||
        isDescendantPath(declaration.schemaPath, owner)
      ) {
        const authored = enclosing.find(
          (parent) => parent.schemaPath === owner,
        );
        fragment ??= {
          schemaPath,
          order: authored?.order ?? declaration.order,
        };
      }
    }
    if (fragment === undefined) hasUngatedDeclaration = true;
    else fragmentGate ??= fragment;
  }
  return hasUngatedDeclaration ? undefined : fragmentGate;
}
