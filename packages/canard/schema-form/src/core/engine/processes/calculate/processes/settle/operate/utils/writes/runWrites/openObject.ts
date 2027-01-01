import type { State } from '../../../../../../structures/state/types/state';
import { createContainers } from '../../../../utils/install/createContainers';
import { copyOwnKeys } from '../../../../utils/install/copyOwnKeys';

/**
 * Give a hidden object without a source an empty one and leave its declared children as they are. The record is parked
 * like any other value written there.
 * @param state - The state inside the caller's input.
 * @param id - The object, not live.
 */
export function openObject(state: State, id: number): void {
  createContainers(state, id);
  state.work.parkedValues.set(state.slot[id], {
    value: copyOwnKeys(state, id),
    isPartial: true,
  });
}
