import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';

import type { BlueprintGate } from '../../../../../../structures/blueprint';
import type { GateInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { buildGateCondition } from './buildGateCondition';
import { isFieldActive } from './isFieldActive';
import { readHost } from './readHost';

/**
 * Bind a contribution's gates. A literal `active: true` that is not negated and has no owner conditions adds no
 * condition and is left out. Each gate's prerequisites are the nearest earlier gate of the list that is kept and
 * the kept conditions of its owners (`appliesWhen`), bound for the same contribution. A gate with owner conditions is no
 * one's prerequisite, because it stays undecided while its owner does not apply.
 * @param scope - The build's caches
 * @param gates - The contribution's gates, outermost first, relative to its target
 * @param perTarget - Whether the contribution can change the target's kinds
 * @param actives - The conditions authored for the target itself (`collectFieldActives`)
 * @param group - Name of the group a `virtual-member` host edge enters, for group element contributions
 * @returns The kept gates, outermost first; the shared empty list when the contribution has no gate
 */
export function buildGates(
  scope: BuildScope,
  gates: readonly BlueprintGate[],
  perTarget: boolean,
  actives: ReadonlySet<string>,
  group?: string,
): readonly GateInput[] {
  if (gates.length === 0) return EMPTY_ARRAY;
  const bound = new Map<BlueprintGate, GateInput>();
  const bind = (gate: BlueprintGate): GateInput => {
    const held = bound.get(gate);
    if (held) return held;
    let previous = gates.indexOf(gate) - 1;
    while (previous >= 0 && (isUnconditional(gates[previous]) || gates[previous].appliesWhen !== undefined)) previous--;
    const owners = (gate.appliesWhen ?? []).filter((owner) => !isUnconditional(owner));
    const clauses = previous >= 0 ? [gates[previous], ...owners] : owners;
    const built: GateInput = Object.freeze({
      schemaPath: gate.schemaPath,
      negated: gate.isNegated === true,
      host: Object.freeze(readHost(gate.hostEdges, group)),
      perTarget,
      isOfField: gate.kind === CONTROL_KEY.active && !gate.isFragmentActive,
      ...(isFieldActive(gate, actives) && { decidesField: Object.freeze({ appliesWhen: Object.freeze(owners.map(bind)) }) }),
      prerequisites: Object.freeze(clauses.map(bind)),
      condition: buildGateCondition(scope, gate),
    });
    bound.set(gate, built);
    return built;
  };
  return gates.filter((gate) => !isUnconditional(gate)).map(bind);
}

/**
 * Tell a literal that adds no condition.
 * @param gate - A blueprint gate
 * @returns Whether the gate is `active: true`, not negated, with no owner conditions
 */
function isUnconditional(gate: BlueprintGate): boolean {
  return gate.kind === CONTROL_KEY.active && gate.condition === true && gate.isNegated !== true && gate.appliesWhen === undefined;
}
