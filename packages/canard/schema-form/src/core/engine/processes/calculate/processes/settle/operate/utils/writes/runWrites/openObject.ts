import type { State } from '../../../../../../structures/state/types/state';
import { createContainers } from '../../../../utils/install/createContainers';
import { copyOwnRecord } from '../../../../utils/install/copyOwnRecord';

/**
 * Give a hidden object without a source an empty one and leave its declared children as they are. The record is parked
 * like any other value written there.
 * @param state - The state inside the caller's input.
 * @param id - The object, not live.
 */
export function openObject(state: State, id: number): void {
  createContainers(state, id);
  state.work.parked.set(state.slot[id], {
    value: copyOwnRecord(state, id),
    isPartial: true,
  });
}
