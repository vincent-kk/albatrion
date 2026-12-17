import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { resolveLiveItem } from '../../../../structures/state/utils/selections/resolveLiveItem';
import { relive } from './relive';

/**
 * Give the items a scoped load created their liveness, each array in the scope outermost first, including items
 * created inside an item that kept its identity (alignment keeps live items).
 *
 * @param form - the mounted form; revives items through `relive`.
 * @param id - the root of the scope: an object, array or item occurrence id; other kinds are ignored.
 */
export function reliveItems(form: Form, id: number) {
  const kind = form.kind[id];
  if (kind === ARRAY) {
    if (form.template[id].template[form.local[id]] === null) return;
    for (const item of form.items[id]!) {
      relive(form, item);
      reliveItems(form, resolveLiveItem(form, item));
    }
    return;
  }
  if (kind !== OBJECT) return;
  const instanceMap = form.instanceMap[id];
  for (const childOccurrence of form.template[id].children[form.local[id]]) {
    if (form.graph.hasRecursiveLayout && !form.live[instanceMap[childOccurrence]]) relive(form, instanceMap[childOccurrence]);
    reliveItems(form, instanceMap[childOccurrence]);
  }
}
