import { EMPTY } from '../../../../../../structures/state/constants/empty';
import type { State } from '../../../../../../structures/state/types/state';
import { createContainers } from '../../../../utils/install/createContainers';
import { noteReceived } from '../../../../utils/install/noteReceived';
import { setObjectSource } from '../../../../utils/install/setObjectSource';
import { copyOwnRecord } from './copyOwnRecord';

/**
 * Give an object without a source an empty one and leave its declared children as they are. The record of a hidden
 * object is parked like any other value written there.
 * @param state - The state inside the caller's input.
 * @param id - The object.
 */
export function openObject(state: State, id: number): void {
  createContainers(state, id);
  if (state.live[id]) {
    noteReceived(state, id, []);
    return setObjectSource(state, id, EMPTY);
  }
  state.work.parked.set(state.slot[id], {
    value: copyOwnRecord(state, id),
    isPartial: true,
  });
}
