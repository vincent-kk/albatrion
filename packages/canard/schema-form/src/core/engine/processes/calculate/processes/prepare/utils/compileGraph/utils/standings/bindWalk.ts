import type {
  SelectionContribution,
  SlotWalk,
} from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindPlaceOrder } from '../bindTemplateRoot/bindPlaceOrder';
import { bindJoinedGate, isJoinedGate } from '../compileSelectionField/bindJoinedGate';
import { bindSelectionGate } from '../compileSelectionField/bindSelectionGate';
import { makeGateCoordinate } from '../compileSelectionField/makeGateCoordinate';
import { getMovableRoots } from './getMovableRoots';
import { isOrderedByWays } from './isOrderedByWays';
import { listMovable } from './listMovable';
import { listWays } from './listWays';

/**
 * Bind the ways to the contributions of an address, from which their order follows.
 * @param unit - The unit; learns where the contributions stand that several ways bring.
 * @param field - The first field occurrence of the address.
 * @param contributions - The contributions.
 * @param context - The occurrence of the context in the root unit.
 * @returns Undefined where the contributions stand to each other as they were compiled, whatever is open.
 */
export function bindWalk(
  unit: CompileUnit,
  field: number,
  contributions: readonly Pick<SelectionContribution, 'edge' | 'input' | 'guards'>[],
  context: number,
): SlotWalk | undefined {
  const parent = unit.graph.parent[field];
  // The references beside which settings stand tell the order of the place the template was compiled for.
  const isReferred =
    unit.headCount > 0 &&
    contributions.length > 1 &&
    contributions.some(({ input }) => input.referencePriority);
  if (!isReferred && !isOrderedByWays(unit, parent, contributions))
    return undefined;
  const { ways, opens, bare } = listWays(unit, parent, contributions, (gates) =>
    gates.flatMap((gate) => {
      if (gate.decidesField) return [];
      if (!isJoinedGate(gate) || gate.host.climbSteps > 0)
        return [bindSelectionGate(unit, field, gate, context)];
      const occurrence = bindJoinedGate(unit, field, gate, context, true);
      return occurrence === undefined ? [] : [makeGateCoordinate(occurrence, gate)];
    }),
  );
  const roots = ways.flat().flatMap(({ standing }) => (standing ? [standing.root] : []));
  const walk: SlotWalk = {
    ways,
    count: contributions.length,
    opens,
    bare,
    order: bindPlaceOrder(unit, roots),
  };
  const noted = getMovableRoots(unit, parent);
  for (const node of listMovable(ways, contributions.length)) {
    const root = noted.get(contributions[node].input);
    if (root === undefined) continue;
    unit.walked.set(root, {
      field,
      walk,
      contributions,
      nodes: [...(unit.walked.get(root)?.nodes ?? []), node],
    });
  }
  return walk;
}
