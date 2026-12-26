import type { FormReading } from '../../types/formReading';
import { findLiveChild } from '../address/findLiveChild';

/**
 * Read a group's tuple: the published values of its member siblings in the group's declared order.
 * @param state - The state; reads each live member's `published` value.
 * @param id - A group occurrence id; its members are children of the same parent.
 * @returns One entry per member name, undefined for a member that is not live.
 */
export function readGroupValue(state: FormReading, id: number): unknown[] {
  const up = state.parent[id];
  return state.template[id].members[state.local[id]]!.map((name) => {
    const liveChild = findLiveChild(state, up, name);
    return liveChild < 0 ? undefined : state.published[liveChild];
  });
}
