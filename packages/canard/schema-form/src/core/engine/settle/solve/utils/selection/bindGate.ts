import {
  appendSegment,
  parsePointerSegments,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintGate } from '../../../../blueprint';
import { collectIfGateReadNames } from '../../../utils/collectIfGateReadNames';
import type { BoundDeclaration } from '../../types/boundDeclaration';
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
  declaration: BoundDeclaration,
  target: string,
): BoundGate => {
  let frame = declaration.frame;
  while (frame && !frame.addresses.has(gate.hostPath)) frame = frame.parent;
  let host = frame?.pointer ?? target;
  if (!frame && isAtOrBelow(gate.hostPath, declaration.path)) {
    const climbs =
      parsePointerSegments(declaration.path).length -
      parsePointerSegments(gate.hostPath).length;
    for (let level = 0; level < climbs; level++)
      host = resolvePointer(host, '..');
  } else if (!frame) host = gate.hostPath;
  const expression = state.expressions.get(gate.schemaPath);
  const names: string[] = [];
  const ifNames =
    gate.kind === 'if' && collectIfGateReadNames(gate.condition, names, false)
      ? names
      : undefined;
  const reads =
    gate.kind === 'active'
      ? (expression?.dependencies.map((read) => resolvePointer(host, read)) ??
        [])
      : gate.kind === 'discriminator'
        ? [appendSegment(host, gate.condition.propertyName)]
        : (ifNames?.map((name) => appendSegment(host, name)) ?? [host]);
  const rawTarget =
    typeof declaration.schema === 'object' &&
    declaration.schema.type !== undefined &&
    reads.includes(target)
      ? target
      : undefined;
  const previous = declaration.gates[declaration.gates.indexOf(gate) - 1];
  const owner = gate.appliesWhen?.at(-1);
  const prerequisites = [...new Set([previous, owner])].flatMap((clause) =>
    clause ? [bindGate(state, clause, declaration, target)] : [],
  );
  return {
    key: JSON.stringify([gate.kind, gate.schemaPath, host, rawTarget]),
    gate,
    host,
    expression,
    reads,
    rawTarget,
    ifNames,
    declaration,
    prerequisites,
  };
};
