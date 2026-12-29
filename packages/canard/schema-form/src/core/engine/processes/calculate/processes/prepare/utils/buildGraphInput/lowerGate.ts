import type { GateInput } from '../../../../structures/contract/types/graphInput';

/** Annotates the map; an argument-less `new Map()` would be `Map<any, any>`. */
type GatesBySteps = Map<number, GateInput>;

/** One object for one condition and distance, so that what waits for it is bound once. */
const lowered = new WeakMap<GateInput, GatesBySteps>();

/**
 * Tell a condition from a host further out.
 * @param gate - The condition, told from a field.
 * @param steps - The steps from the field to the host.
 */
export function lowerGate(gate: GateInput, steps: number): GateInput {
  if (steps === 0) return gate;
  const bySteps: GatesBySteps = lowered.get(gate) ?? new Map();
  lowered.set(gate, bySteps);
  const known = bySteps.get(steps) ?? {
    ...gate,
    host: { ...gate.host, climbSteps: gate.host.climbSteps - steps },
    prerequisites: gate.prerequisites.map((each) => lowerGate(each, steps)),
  };
  bySteps.set(steps, known);
  return known;
}
