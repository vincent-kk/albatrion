import { VIRTUAL } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { readGroupValue } from '../../../../structures/state/utils/readings/readGroupValue';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';

/**
 * Publish the tuple of every virtual group whose liveness changed or one of whose members published a change (MODEL
 * 174, virtual groups: a group publishes its members' tuple, `undefined` when it is not live), and call its listeners
 * outside a batch. A group whose tuple equals its published one publishes nothing.
 * @param form - The mounted form at commit. Sets `published` of each group whose tuple changed; outside a batch calls
 * that group's listeners.
 * @param changed - The occurrences the operation changed (`form.changed`).
 * @param count - The number of entries of `changed` to read.
 * @param notify - The occurrences this commit published.
 */
export function publishGroups(
  form: Form,
  changed: readonly number[],
  count: number,
  notify: number[],
) {
  let groups: number[] | null = null;
  for (let index = 0; index < count; index++)
    if (form.kind[changed[index]] === VIRTUAL) (groups ??= []).push(changed[index]);
  for (let notifyIndex = 0; notifyIndex < notify.length; notifyIndex++) {
    const id = notify[notifyIndex];
    const mg = form.template[id].memberGroups[form.local[id]];
    if (mg !== undefined)
      for (let mgIndex = 0; mgIndex < mg.length; mgIndex++)
        (groups ??= []).push(form.instanceMap[id][mg[mgIndex]]);
  }
  if (groups !== null)
    for (const group of new Set(groups)) {
      const tuple = form.live[group] ? readGroupValue(form, group) : undefined;
      if (isSameOutput(form.published[group], tuple)) continue;
      form.published[group] = tuple;
      if (form.injections) notify.push(group);
      const list = form.listeners[group];
      if (list) for (let listIndex = 0; listIndex < list.length; listIndex++) list[listIndex]();
    }
}
