// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BoundDeclaration } from '../../../../../../types/boundDeclaration';
import type { ProjectionState } from '../../../../../../types/projectionState';
import { bindDeclarationGates } from '../../selection/bindDeclarationGates';

/**
 * Find every decision read by this occurrence's selection, including metadata-only facets.
 * @param state - Current layout's cached gate bindings
 * @param pointer - Concrete address where contributions are selected
 * @param declarations - Preselection contributions from every route to the address
 * @returns Decision keys that can invalidate this projection, when there are any
 */
export function readProjectionGateKeys(
  state: ProjectionState,
  pointer: string,
  declarations: readonly (readonly BoundDeclaration[])[],
): ReadonlySet<string> | undefined {
  let keys: Set<string> | undefined;
  for (const route of declarations)
    for (const declaration of route) {
      if (declaration.isValidationOnly || declaration.gates.length === 0)
        continue;
      const pending = [...bindDeclarationGates(state, declaration, pointer)];
      const seen = new Set();
      for (const gate of pending) {
        if (seen.has(gate)) continue;
        seen.add(gate);
        (keys ??= new Set()).add(gate.key);
        pending.push(...gate.prerequisites);
      }
    }
  return keys;
}
