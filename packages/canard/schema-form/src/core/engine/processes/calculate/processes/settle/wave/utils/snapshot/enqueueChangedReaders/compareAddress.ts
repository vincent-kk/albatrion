import {
  ARRAY,
  LEAF,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { InstanceMap } from '../../../../../../structures/state/types/occurrenceTable';
import type { State } from '../../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../../structures/state/utils/readings/excludesContainer';
import { readOutput } from '../../../../../../structures/state/utils/readings/readOutput';
import { readUnownedValue } from '../../../../../../structures/state/utils/readings/readUnownedValue';
import { readWhole } from '../../../../../../structures/state/utils/readings/readWhole';
import { findLiveTwin } from '../../../../../../structures/state/utils/selections/findLiveTwin';
import { enqueue } from '../../../../utils/queue/enqueue';
import { enqueueReaders } from '../../../../utils/queue/enqueueReaders';
import { compareKeys } from './compareKeys';
import { compareRows } from './compareRows';
import { enqueueIfChanged } from './enqueueIfChanged';

/**
 * Compare what an address shows with the snapshot, and follow the change down to the fields that stay. Where no field
 * showed and none shows, everything below is a part of one value, so the walk ends there while that value is the same: a
 * closed level that opens does not ask the levels that stay closed in it.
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
  const holdsMore = state.kind[slot] !== LEAF || state.selectionAt[slot];
  if (live < 0 && holdsMore && staysUnowned(state, slot)) return;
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
/** Tell whether an address without a field had none in the snapshot either, and shows the same value. */
function staysUnowned(state: State, slot: number): boolean {
  return (
    findLiveTwin(state.snapshot, slot) < 0 &&
    Object.is(
      readUnownedValue(state.snapshot, slot),
      readUnownedValue(state, slot),
    )
  );
}
/**
 * Tell whether the same field shows as in the snapshot and can still read a value of its own kind, or still cannot. One that
 * shows an object or a list whole, before or now, does not stay: what is read below it is a part of that value.
 */
function staysField(state: State, slot: number, live: number): boolean {
  const { snapshot } = state;
  if (live < 0 || live !== findLiveTwin(snapshot, slot)) return false;
  const isLeaf = state.kind[live] === LEAF;
  // What `readUndivided` tells of both, read here because every field that a wave reached is compared.
  const now = isLeaf ? state.solved[live] : readWhole(state, live, state.stored[slot]);
  const before = isLeaf ? snapshot.solved[live] : readWhole(snapshot, live, snapshot.stored[slot]);
  const holdsParts =
    (typeof now === 'object' && now !== null) ||
    (typeof before === 'object' && before !== null);
  if (holdsParts) return false;
  return (
    isLeaf ||
    excludesContainer(state, live) === excludesContainer(snapshot, live)
  );
}
