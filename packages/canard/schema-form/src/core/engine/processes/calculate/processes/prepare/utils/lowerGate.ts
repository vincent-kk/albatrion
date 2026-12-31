import type { GateInput } from '../../../structures/contract/types/graphInput';
import { CONDITION_WAYS_KEY } from '../constants/gateCondition';
import { lowerWays } from './lowerGate/lowerWays';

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
