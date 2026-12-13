import {
  appendSegment,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type { BlueprintGate } from '../../../../blueprint';
import { collectIfGateReadNames } from '../../../utils/collectIfGateReadNames';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import type { BoundGate } from '../../types/boundGate';
import type { ProjectionState } from '../../types/projectionState';
import { hasTypeEffect } from './hasTypeEffect';
import { isUnconditionalGate } from './isUnconditionalGate';
import { readGateHost } from './readGateHost';

/**
 * Rebind one condition to the concrete occurrence of its declaration target.
 * @param state - Compiled expressions for the current blueprint
 * @param gate - Authored condition, possibly reused across targets
 * @param declaration - Contribution bearing the condition in its template
 * @param target - Concrete data pointer of the contribution
 * @param bound - Bindings already calculated for this contribution and target
 * @returns Condition occurrence with its argument addresses
 */
export const bindGate = (
  state: ProjectionState,
  gate: BlueprintGate,
  declaration: BoundDeclaration,
  target: string,
  bound: Map<BlueprintGate, BoundGate>,
): BoundGate => {
  const existing = bound.get(gate);
  if (existing) return existing;
  const host = readGateHost(gate, declaration.gateFrame);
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
    hasTypeEffect(declaration) && reads.includes(target) ? target : undefined;
  let previousIndex = declaration.gates.indexOf(gate) - 1;
  while (
    previousIndex >= 0 &&
    isUnconditionalGate(declaration.gates[previousIndex])
  )
    previousIndex--;
  const previous = declaration.gates[previousIndex];
  const owners =
    gate.appliesWhen?.filter((owner) => !isUnconditionalGate(owner)) ?? [];
  const clauses = previous ? [previous, ...owners] : owners;
  const prerequisites = clauses.map((clause) =>
    bindGate(state, clause, declaration, target, bound),
  );
  const occurrence = {
    key: JSON.stringify([gate.kind, gate.schemaPath, host, rawTarget]),
    gate,
    host,
    expression,
    reads,
    rawTarget,
    ...(gate.kind === 'if' && ifNames === undefined && rawTarget === host && { readsStoredHost: true as const }),
    ifNames,
    declaration,
    prerequisites,
  };
  bound.set(gate, occurrence);
  return occurrence;
};
