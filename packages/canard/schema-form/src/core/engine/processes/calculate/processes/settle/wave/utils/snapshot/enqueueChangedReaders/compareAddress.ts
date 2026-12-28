import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';
import { readOutput } from '../../../../../../structures/state/utils/readings/readOutput';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { enqueue } from '../../../../utils/queue/enqueue';
import { enqueueReaders } from '../../../../utils/queue/enqueueReaders';
import { compareKeys } from './compareKeys';
import { compareRows } from './compareRows';
import { enqueueIfChanged } from './enqueueIfChanged';

/**
 * Compare what an address shows with the snapshot, and follow the change down to the fields that stay.
 * @param state - The state; the readers of what differs join their queues.
 * @param id - An occurrence at the address.
 * @param seen - The address slots compared already; gains this one.
 */
export function compareAddress(
  state: State,
  id: number,
  seen: Set<number>,
): void {
  const slot = state.slot[id];
  if (seen.has(slot)) return;
  seen.add(slot);
  // A position cell keeps what it read and compares that itself.
  for (const cell of state.cellReaders[slot] ?? []) enqueue(state, cell);
  const live = findLiveTwin(state, slot);
  if (staysField(state, slot, live)) {
    if (!Object.is(readOutput(state.snapshot, live), readOutput(state, live)))
      enqueueReaders(state, live);
    if (state.kind[live] === OBJECT)
      compareKeys(state, live, (child) => compareAddress(state, child, seen));
    return;
  }
  // Every type of an address has the same readers.
  enqueueIfChanged(state, slot);
  const map = state.instanceMap[slot];
  for (const local of state.selectionAt[slot]?.twins ?? [state.local[slot]]) {
    const twin = map[local];
    if (state.kind[twin] === ARRAY)
      compareRows(state, twin, (row) => compareAddress(state, row, seen));
    if (state.kind[twin] !== OBJECT) continue;
    for (const child of state.contentTemplate[twin].children[
      state.contentLocal[twin]
    ])
      compareAddress(state, state.contentMap[twin][child], seen);
    const inner =
      state.contentMap[twin] === map
        ? undefined
        : state.contentTemplate[twin].keysBelow?.get(0);
    if (inner) compareNames(state, state.contentMap[twin], inner);
  }
  const names = state.template[slot].keysBelow?.get(state.local[slot]);
  if (names) compareNames(state, map, names);
}
/** Compare the names that rules of one instance read below an address without a declaration. */
function compareNames(
  state: State,
  map: InstanceMap,
  names: ReadonlyMap<string, readonly number[]>,
): void {
  for (const list of names.values())
    for (const key of list) enqueueIfChanged(state, map[key]);
}
/** Tell whether the same field shows as in the snapshot and can still read a value of its own kind, or still cannot. */
function staysField(state: State, slot: number, live: number): boolean {
  const { snapshot } = state;
  if (live < 0 || live !== findLiveTwin(snapshot, slot)) return false;
  if (state.kind[live] === LEAF) return true;
  return excludesContainer(state, live) === excludesContainer(snapshot, live);
}
