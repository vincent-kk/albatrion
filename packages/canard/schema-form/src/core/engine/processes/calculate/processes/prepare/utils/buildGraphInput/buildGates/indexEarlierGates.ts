import type { BlueprintGate } from '../../../../../../../structures/blueprint';
import { PLACE_ANSWER } from '../../../constants/gateCondition';

/**
 * Tell what is asked before each condition of a list: the nearest earlier one without owner conditions. What an open alternative asks
 * for its pieces is asked side by side (`BlueprintGate.isAssumed`). All of it together, which names itself what it is asked behind
 * (`GateWays.after`), stands before the conditions of a child, as does the one in front of it. So does the answer of the place that
 * uses a template, which stands for everything around the template, whatever it is made of.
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
    else if (!gate.isAssumed || gate.condition === PLACE_ANSWER) near = [gate];
  }
  return earlier;
}
