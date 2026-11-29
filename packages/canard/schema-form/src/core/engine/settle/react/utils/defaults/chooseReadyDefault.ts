import type { DefaultPlace } from '../../../types/solvedState';
import { compareReactionOrder } from '../order/compareReactionOrder';

/**
 * Choose the earliest candidate whose dependency component is ready.
 * @param candidates - Effective fills eligible in this operation.
 * @param waits - Direct prerequisites through still-eligible slots.
 * @returns The first ready candidate, or undefined if the candidate list is empty.
 */
export function chooseReadyDefault(
  candidates: readonly DefaultPlace[],
  waits: ReadonlyMap<string, ReadonlySet<string>>,
): DefaultPlace | undefined {
  const reachableBySlot = new Map<string, ReadonlySet<string>>();
  const candidateSlots = new Set(candidates.map(({ slot }) => slot));
  return [...candidates].sort(compareReactionOrder).find(({ slot }) => {
    for (const prerequisite of reachable(slot))
      if (
        candidateSlots.has(prerequisite) &&
        !reachable(prerequisite).has(slot)
      )
        return false;
    return true;
  });

  /**
   * Find pending slots reachable by at least one prerequisite step.
   * @param slot - Starting vertex.
   * @returns Prerequisites reachable from this slot, including itself in a cycle.
   */
  function reachable(slot: string): ReadonlySet<string> {
    const known = reachableBySlot.get(slot);
    if (known) return known;
    const visited = new Set(waits.get(slot));
    for (const next of visited)
      for (const prerequisite of waits.get(next) ?? [])
        visited.add(prerequisite);
    reachableBySlot.set(slot, visited);
    return visited;
  }
}
