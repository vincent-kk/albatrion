import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type {
  BlueprintGate,
  GateWays,
} from '../../../../../../structures/blueprint';
import type { GateInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { buildGateCondition } from './buildGateCondition';
import { isFieldActive } from './isFieldActive';
import { lowerGate } from './lowerGate';
import { readHost } from './readHost';

/**
 * Bind a contribution's gates. Each gate's prerequisites are the nearest earlier gate of the list without owner conditions and
 * the conditions of its owners (`appliesWhen`), bound for the same contribution. A gate with owner conditions is no
 * one's prerequisite, because it stays undecided while its owner does not apply.
 * @param scope - The build's caches
 * @param gates - The contribution's gates, outermost first, relative to its target
 * @param group - Name of the group a `virtual-member` host edge enters, for group element contributions
 * @param before - What the first gate waits for, in the list of one way of a joined gate
 * @returns The gates, outermost first; the shared empty list when the contribution has no gate
 */
export function buildGates(
  scope: BuildScope,
  gates: readonly BlueprintGate[],
  group?: string,
  before?: GateInput,
): readonly GateInput[] {
  if (gates.length === 0) return EMPTY_ARRAY;
  const bound = new Map<BlueprintGate, GateInput>();
  const bind = (gate: BlueprintGate): GateInput => {
    const held = bound.get(gate);
    if (held) return held;
    let previous = gates.indexOf(gate) - 1;
    while (previous >= 0 && gates[previous].appliesWhen !== undefined) previous--;
    const owners = gate.appliesWhen ?? [];
    const earlier = previous >= 0 ? bind(gates[previous]) : before;
    const prerequisites = [...(earlier ? [earlier] : []), ...owners.map(bind)];
    const host = readHost(gate.hostEdges, group);
    const lists =
      gate.kind === 'ways'
        ? buildLists(scope, gate.condition, earlier && lowerGate(earlier, host.climbSteps))
        : undefined;
    const built: GateInput = Object.freeze({
      schemaPath: gate.schemaPath,
      negated: gate.isNegated === true,
      host: Object.freeze(host),
      isOfField: lists
        ? lists.some((list) => list.every(({ isOfField }) => isOfField))
        : gate.kind === CONTROL_KEY.active && !gate.isFragmentActive,
      ...(isFieldActive(gate) && { decidesField: Object.freeze({ appliesWhen: Object.freeze(owners.map(bind)) }) }),
      prerequisites: Object.freeze(prerequisites),
      condition:
        gate.kind === 'ways'
          ? Object.freeze({ ways: gate.condition.id, lists: lists! })
          : buildGateCondition(scope, gate),
    });
    bound.set(gate, built);
    return built;
  };
  return gates.map(bind);
}

/** Bind the conditions of the ways of one declaration once for everything that is asked before them. */
function buildLists(
  scope: BuildScope,
  ways: GateWays,
  before: GateInput | undefined,
): readonly (readonly GateInput[])[] {
  const byBefore = scope.wayLists.get(ways) ?? new Map();
  scope.wayLists.set(ways, byBefore);
  const lists =
    byBefore.get(before) ??
    Object.freeze(ways.lists.map((list) => buildGates(scope, list, undefined, before)));
  byBefore.set(before, lists);
  return lists;
}
