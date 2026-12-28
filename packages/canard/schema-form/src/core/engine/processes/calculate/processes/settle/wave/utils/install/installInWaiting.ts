import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { InjectionWrite } from '../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveChild } from '../../../../../structures/state/utils/address/findLiveChild';
import { resolveLiveItem } from '../../../../../structures/state/utils/selections/resolveLiveItem';
import { parkValue } from '../../../utils/install/parkValue';
import { MISSING_POSITION, NOTHING_WRITTEN } from '../../constants/unwritten';
import { placeWithin } from './placeWithin';

/**
 * Write inside a whole value that an earlier write of the wave left waiting for a hidden field. No field divides that
 * value before the layout step, so the rest of the address lies in it, declared or not.
 * @param state - The state in the reaction phase; the waiting value is replaced.
 * @param path - The address, as far as fields take it.
 * @param below - The names after it.
 * @param value - The value, undefined to clear.
 * @returns Why no live field changed, or undefined when no value waits above the end of the address.
 */
export function installInWaiting(
  state: State,
  path: InjectionWrite['path'],
  below: InjectionWrite['below'],
  value: unknown,
): number | undefined {
  if (state.work.parked.size === 0) return undefined;
  const names = [...path.map(String), ...below];
  let id = 0;
  for (let depth = 0; depth < names.length; depth++) {
    const waiting = state.work.parked.get(state.slot[id]);
    if (waiting && !waiting.isPartial) {
      const placed = placeWithin(waiting.value, names.slice(depth), value);
      parkValue(state, id, placed.value);
      return placed.hasPosition ? NOTHING_WRITTEN : MISSING_POSITION;
    }
    const next =
      depth < path.length ? findBelow(state, id, path[depth]) : undefined;
    if (next === undefined) return undefined;
    id = next;
  }
  return undefined;
}
/** Find the occurrence one step below a container, or nothing when it shows another kind or has no such row. */
function findBelow(
  state: State,
  id: number,
  step: string | number,
): number | undefined {
  if (typeof step === 'number') {
    const isRow = state.kind[id] === ARRAY && step < state.members[id];
    return isRow ? resolveLiveItem(state, state.items[id]![step]) : undefined;
  }
  const live = findLiveChild(state, id, step);
  if (live >= 0) return live;
  const first = state.template[id].childByKey[state.local[id]]?.get(step)?.[0];
  return first === undefined ? undefined : state.instanceMap[id][first];
}
