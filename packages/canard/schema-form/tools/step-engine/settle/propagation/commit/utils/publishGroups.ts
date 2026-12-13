import { VIRTUAL } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { readGroupValue } from '../../utils/readings/readGroupValue';
import { isSameOutput } from '../../utils/values/isSameOutput';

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
  for (let i = 0; i < count; i++)
    if (form.kind[changed[i]] === VIRTUAL) (groups ??= []).push(changed[i]);
  for (let i = 0; i < notify.length; i++) {
    const id = notify[i];
    const mg = form.tmpl[id].memberGroups[form.local[id]];
    if (mg !== undefined)
      for (let k = 0; k < mg.length; k++)
        (groups ??= []).push(form.inst[id][mg[k]]);
  }
  if (groups !== null)
    for (const v of new Set(groups)) {
      const tuple = form.live[v] ? readGroupValue(form, v) : undefined;
      if (isSameOutput(form.published[v], tuple)) continue;
      form.published[v] = tuple;
      if (form.injections) notify.push(v);
      if (form.batchDepth > 0) continue;
      const list = form.listeners[v];
      if (list) for (let j = 0; j < list.length; j++) list[j]();
    }
}
