import type { GateInput } from '../../../structures/contract/types/graphInput';
import { CONDITION_WAYS_KEY } from '../constants/gateCondition';

/** The condition of a joined gate. */
type WaysCondition = Extract<GateInput['condition'], { readonly ways: string }>;

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type GatesBySteps = Map<number, GateInput>;

/** One object for one condition and distance, so that what waits for it is bound once. */
const lowered = new WeakMap<GateInput, GatesBySteps>();

/**
 * Tell a condition from a host further out. A joined one told from below that host moves out to it with its lists.
 * @param gate - The condition, told from a field.
 * @param steps - The steps from the field to the host.
 */
export function lowerGate(gate: GateInput, steps: number): GateInput {
  if (steps === 0) return gate;
  const bySteps: GatesBySteps = lowered.get(gate) ?? new Map();
  lowered.set(gate, bySteps);
  const { condition, host, prerequisites } = gate;
  const below = steps - host.climbSteps;
  const isMoved = below > 0 && CONDITION_WAYS_KEY in condition;
  const known = bySteps.get(steps) ?? {
    ...gate,
    host: { ...host, climbSteps: isMoved ? 0 : -below },
    prerequisites: prerequisites.map((each) => lowerGate(each, steps)),
    ...(isMoved && { condition: lowerWays(condition, below) }),
  };
  bySteps.set(steps, known);
  return known;
}

/** Tell the lists of a joined condition from a host further out. They are bound when something asks for them. */
function lowerWays(
  condition: WaysCondition,
  steps: number,
): WaysCondition {
  const { ways, isAdmission } = condition;
  let lists: WaysCondition['lists'] | undefined;
  return {
    ways: `${ways}^${steps}`,
    ...(isAdmission && { isAdmission }),
    get lists() {
      return (lists ??= condition.lists.map((list) =>
        list.map((each) => lowerGate(each, steps)),
      ));
    },
  };
}
