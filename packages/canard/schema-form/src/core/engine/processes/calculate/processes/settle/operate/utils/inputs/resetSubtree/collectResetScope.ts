import { ARRAY, OBJECT } from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../../structures/state/types/form';
import { resolveLiveItem } from '../../../../../../structures/state/utils/selections/resolveLiveItem';

/**
 * Collect a reset scope after the load has installed the resulting item positions.
 * @param form - The installed form.
 * @param id - The root occurrence of the reset.
 * @returns Its fields and installed item positions in traversal order.
 */
export function collectResetScope(form: Form, id: number): number[] {
  const scope: number[] = [];
  // The scope is collected after the load, so it holds the items the original data recreated.
  const collect = (occurrence: number) => {
    scope.push(occurrence);
    if (form.kind[occurrence] === ARRAY) {
      if (form.template[occurrence].template[form.local[occurrence]] !== null)
        for (const item of form.items[occurrence]!) collect(resolveLiveItem(form, item));
      return;
    }
    if (form.kind[occurrence] !== OBJECT) return;
    const instanceMap = form.instanceMap[occurrence];
    for (const childOccurrence of form.template[occurrence].children[form.local[occurrence]]) collect(instanceMap[childOccurrence]);
  };
  collect(id);
  return scope;
}
