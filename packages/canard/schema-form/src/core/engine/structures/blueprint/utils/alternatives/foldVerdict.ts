import type { BlueprintGate, GateWays } from '../../types/node';
import type { Verdict } from '../../types/verdict';
import { createBlueprintGate } from '../gates/createBlueprintGate';
import { describeGate } from '../gates/describeGate';

/**
 * Join what an open alternative asks into one condition, which counts as passed while nothing is decided: no piece is chosen
 * then, and the types that are written take the container.
 * @param gateWays - The joined conditions of the blueprint; gains a new one.
 * @param after - The conditions the alternative stands under itself, told from the container.
 * @param verdict - What it asks (`judgePlace`); at least one condition.
 */
export function foldVerdict(
  gateWays: Map<string, GateWays>,
  after: readonly BlueprintGate[],
  { askedGates, name: verdict }: Verdict,
): BlueprintGate {
  const name = JSON.stringify(after.map(describeGate)) + verdict;
  const condition =
    gateWays.get(name) ??
    Object.freeze({ id: gateWays.size, lists: [askedGates], after });
  gateWays.set(name, condition);
  return createBlueprintGate({
    kind: 'ways',
    schemaPath: askedGates[0].schemaPath,
    condition,
    isAssumed: true,
  });
}
