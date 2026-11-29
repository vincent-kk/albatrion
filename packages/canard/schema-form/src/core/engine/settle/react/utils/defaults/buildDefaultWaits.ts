import type {
  DefaultDependency,
  LatentDefaultPlace,
} from '../../../types/solvedState';

/**
 * Build the pending-place wait graph, including ancestor selectors and fills.
 * @param pending - Fillable live or latent slots still eligible in the operation.
 * @param dependencies - Direct default-choice dependencies from the solution.
 * @returns Prerequisite slots indexed by the pending slot that waits for them.
 */
export function buildDefaultWaits(
  pending: ReadonlyMap<string, LatentDefaultPlace['path']>,
  dependencies: readonly DefaultDependency[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const placesAt = new Map<string, string[]>();
  const selectorsAt = new Map<string, DefaultDependency[]>();
  for (const [slot, path] of pending)
    appendAt(placesAt, JSON.stringify(path), slot);
  for (const dependency of dependencies)
    if (pending.has(dependency.prerequisiteSlot))
      appendAt(selectorsAt, JSON.stringify(dependency.waiting), dependency);

  const waits = new Map<string, Set<string>>();
  for (const [slot, path] of pending) {
    const prerequisites = new Set<string>();
    for (let depth = 0; depth <= path.length; depth++) {
      const address = JSON.stringify(path.slice(0, depth));
      const isAncestor = depth < path.length;
      if (isAncestor)
        for (const parent of placesAt.get(address) ?? [])
          prerequisites.add(parent);
      for (const dependency of selectorsAt.get(address) ?? [])
        if (isAncestor || slot === dependency.waitingSlot)
          prerequisites.add(dependency.prerequisiteSlot);
    }
    prerequisites.delete(slot);
    waits.set(slot, prerequisites);
  }
  return waits;
}

/**
 * Add one value to a new or existing index entry.
 * @param index - Graph construction index owned by this call.
 * @param key - Serialized typed address.
 * @param value - Slot or selector at the address.
 */
function appendAt<T>(index: Map<string, T[]>, key: string, value: T): void {
  const values = index.get(key);
  if (values) values.push(value);
  else index.set(key, [value]);
}
