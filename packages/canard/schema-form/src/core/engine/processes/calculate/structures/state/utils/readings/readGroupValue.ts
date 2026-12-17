import type { Form } from '../../types/form';
import { findLiveChild } from '../address/findLiveChild';

/**
 * Read a group's tuple: the published values of its member siblings in the group's declared order.
 * @param form - The form; reads each live member's `published` value.
 * @param id - A group occurrence id; its members are children of the same parent.
 * @returns One entry per member name, undefined for a member that is not live.
 */
export function readGroupValue(form: Form, id: number): unknown[] {
  const up = form.parent[id];
  return form.template[id].members[form.local[id]]!.map((name) => {
    const liveChild = findLiveChild(form, up, name);
    return liveChild < 0 ? undefined : form.published[liveChild];
  });
}
