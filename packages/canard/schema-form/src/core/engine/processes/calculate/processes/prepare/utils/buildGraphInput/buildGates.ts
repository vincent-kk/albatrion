import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type {
  BlueprintGate,
  GateWays,
} from '../../../../../../structures/blueprint';
import type { GateInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { buildGateCondition } from './buildGateCondition';
import { indexEarlierGates } from './buildGates/indexEarlierGates';
import { isAssumed } from './isAssumed';
import { isFieldActive } from './isFieldActive';
import { isOfField } from './isOfField';
import { lowerGate } from '../lowerGate';
import { readHost } from './readHost';

/** The condition of a joined gate. */
type WaysCondition = Extract<GateInput['condition'], { readonly ways: string }>;

/**
 * Bind a contribution's gates. Each gate's prerequisites are what is asked before it (`indexEarlierGates`) and the conditions of
 * its owners (`appliesWhen`), bound for the same contribution. A gate with owner conditions is no one's prerequisite, because
 * it stays undecided while its owner does not apply.
 * @param scope - The build's caches
 * @param gates - The contribution's gates, outermost first, relative to its target
 * @param group - Name of the group a `virtual-member` host edge enters, for group element contributions
 * @param before - What the first gate waits for, in a list of a joined condition
 * @returns The gates, outermost first; the shared empty list when the contribution has no gate
 */
export function buildGates(
  scope: BuildScope,
  gates: readonly BlueprintGate[],
  group?: string,
  before?: GateInput,
): readonly GateInput[] {
  if (gates.length === 0) return EMPTY_ARRAY;
  const earlierOf = indexEarlierGates(gates);
  const bound = new Map<BlueprintGate, GateInput>();
  const bind = (gate: BlueprintGate): GateInput => {
    const held = bound.get(gate);
    if (held) return held;
    const owners = gate.appliesWhen ?? [];
    const near = (earlierOf.get(gate) ?? []).map(bind);
    const earlier = near.length === 0 && before ? [before] : near;
    const host = readHost(gate.hostEdges, group);
    const built: GateInput = Object.freeze({
      schemaPath: gate.schemaPath,
      negated: gate.isNegated === true,
      host: Object.freeze(host),
      isOfField: isOfField(gate),
      isAssumed: isAssumed(gate) ? true : undefined,
      isRefused: gate.isRefused,
      decidesField: isFieldActive(gate)
        ? Object.freeze({ appliesWhen: Object.freeze(owners.map(bind)) })
        : undefined,
      prerequisites: Object.freeze([...earlier, ...owners.map(bind)]),
      condition:
        gate.kind === 'ways'
          ? createWaysCondition(scope, gate.condition, earlier.at(-1), host.climbSteps)
          : buildGateCondition(scope, gate),
    });
    bound.set(gate, built);
    return built;
  };
  return gates.map(bind);
}

/**
 * Create the condition that holds while one of several lists does. The lists are bound when something asks for them, because
 * the scan for recursions asks for none: a schema that meets without end is refused by it, and binding the lists would take
 * several times as long.
 */
function createWaysCondition(
  scope: BuildScope,
  ways: GateWays,
  earlier: GateInput | undefined,
  climbSteps: number,
): WaysCondition {
  let lists: WaysCondition['lists'] | undefined;
  return Object.freeze({
    ways: String(ways.id),
    ...(ways.after && { isAdmission: true }),
    get lists() {
      return (lists ??= buildLists(
        scope,
        ways,
        earlier && lowerGate(earlier, climbSteps),
      ));
    },
  });
}

/** Bind the lists of a joined condition once for everything they are asked behind. */
function buildLists(
  scope: BuildScope,
  ways: GateWays,
  earlier: GateInput | undefined,
): readonly (readonly GateInput[])[] {
  const { after, lists } = ways;
  const before = after ? undefined : earlier;
  const byBefore = scope.wayLists.get(ways) ?? new Map();
  scope.wayLists.set(ways, byBefore);
  const bound =
    byBefore.get(before) ??
    Object.freeze(
      lists.map((list) =>
        after
          ? buildGates(scope, [...after, ...list]).slice(after.length)
          : buildGates(scope, list, undefined, before),
      ),
    );
  byBefore.set(before, bound);
  return bound;
}
