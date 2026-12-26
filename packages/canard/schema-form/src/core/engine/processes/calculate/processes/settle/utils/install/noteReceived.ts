import type { State } from '../../../../structures/state/types/state';
import { isReservedName } from '../../../../structures/state/utils/readings/isReservedName';

/**
 * Note names written to an object that arrives where none was, so the layout step divides it as it divides loaded data.
 * Until then its hidden names are keys, which the conditions read as they were written.
 * @param state - The state before the conditions follow the write; `received` gains the object.
 * @param id - The occurrence that declares the names of the object, live or not.
 * @param names - The written names. Several writes of one input add theirs.
 */
export function noteReceived(
  state: State,
  id: number,
  names: readonly string[],
): void {
  if (!state.graph.hasConditions) return;
  const { received } = state.work;
  const offered = received.get(id) ?? new Set<number>();
  received.set(id, offered);
  const declared = state.template[id].childByKey[state.local[id]]!;
  for (const name of names) {
    const child = state.instanceMap[id][declared.get(name)?.[0] ?? -1];
    if (child !== undefined && isReservedName(state, child)) offered.add(child);
  }
}
