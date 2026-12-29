import type { BlueprintGate } from '../../../../../../../structures/blueprint';

/**
 * Tell what is asked before each condition of a list: the nearest earlier one without owner conditions. What an open alternative asks
 * for its pieces is asked side by side (`BlueprintGate.isAssumed`). All of it together, which names itself what it is asked behind
 * (`GateWays.after`), stands before the conditions of a child, as does the one in front of it.
 * @param gates - The conditions of a contribution, outermost first.
 * @returns The conditions before each one, outermost first.
 */
export function indexEarlierGates(
  gates: readonly BlueprintGate[],
): ReadonlyMap<BlueprintGate, readonly BlueprintGate[]> {
  const earlier = new Map<BlueprintGate, readonly BlueprintGate[]>();
  let near: readonly BlueprintGate[] = [];
  for (const gate of gates) {
    if (!earlier.has(gate)) earlier.set(gate, near);
    if (gate.appliesWhen !== undefined) continue;
    if (gate.kind === 'ways' && gate.condition.after) near = [...near, gate];
    else if (!gate.isAssumed) near = [gate];
  }
  return earlier;
}
