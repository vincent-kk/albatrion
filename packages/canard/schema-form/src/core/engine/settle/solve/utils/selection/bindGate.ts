import {
  appendSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintGate, PropertyDeclaration } from '../../../../blueprint';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectionState } from '../../types/projectionState';
import { isAtOrBelow } from './isAtOrBelow';

/**
 * Rebind one condition to the concrete occurrence of its declaration target.
 * @param state - Compiled expressions for the current blueprint
 * @param gate - Authored condition, possibly reused across targets
 * @param declaration - Contribution bearing the condition in its template
 * @param target - Concrete data pointer of the contribution
 * @returns Condition occurrence with its argument addresses
 */
export const bindGate = (
  state: ProjectionState,
  gate: BlueprintGate,
  declaration: PropertyDeclaration,
  target: string,
): BoundGate => {
  let host = target;
  if (isAtOrBelow(gate.hostPath, declaration.path)) {
    const climbs =
      declaration.path.slice(gate.hostPath.length).split('/').length - 1;
    for (let level = 0; level < climbs; level++)
      host = resolvePointer(host, '..');
  } else host = gate.hostPath;
  const expression = state.expressions.get(gate.schemaPath);
  const reads =
    gate.kind === 'active'
      ? (expression?.dependencies.map((read) => resolvePointer(host, read)) ??
        [])
      : gate.kind === 'discriminator'
        ? [appendSegment(host, gate.condition.propertyName)]
        : [host];
  return {
    key: JSON.stringify([gate.kind, gate.schemaPath, host]),
    gate,
    host,
    expression,
    reads,
    declaration,
    prerequisites: (gate.appliesWhen ?? []).map((prerequisite) =>
      bindGate(state, prerequisite, declaration, target),
    ),
  };
};
