import { describeGate } from '../../../../../../structures/blueprint';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { BlueprintGate } from '../../../../../../structures/blueprint';

/**
 * Read the fixed polarities required for one declaration, leaving opaque predicates abstract.
 * @param gates - The authored clauses required for the declaration
 * @returns Gate identities and polarity, or undefined for a contradictory requirement
 */
export function readStrategyGates(
  gates: readonly BlueprintGate[],
): ReadonlyMap<string, boolean> | undefined {
  const polarities = new Map<string, boolean>();
  for (const gate of gates) {
    const [kind, location, negated, edges, prerequisites] = describeGate(gate);
    if (
      gate.kind === CONTROL_KEY.active &&
      typeof gate.condition === 'boolean' &&
      !prerequisites
    ) {
      if (gate.condition === negated) return undefined;
      continue;
    }
    const key = JSON.stringify([kind, location, edges, prerequisites]);
    const existing = polarities.get(key);
    if (existing === negated) return undefined;
    polarities.set(key, !negated);
  }
  return polarities;
}
