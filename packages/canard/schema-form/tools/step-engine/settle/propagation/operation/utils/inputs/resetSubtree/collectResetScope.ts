import { ARRAY, OBJECT } from '../../../../constants/occurrenceKinds';
import type { Form } from '../../../../types/form';
import { resolveLiveItem } from '../../../../utils/selections/resolveLiveItem';

/**
 * Collect a reset scope after the load has installed the resulting item positions.
 * @param form - The installed form.
 * @param id - The root occurrence of the reset.
 * @returns Its fields and installed item positions in traversal order.
 */
export function collectResetScope(form: Form, id: number): number[] {
  const scope: number[] = [];
  // The scope is collected after the load, so it holds the items the original data recreated.
  const collect = (x: number) => {
    scope.push(x);
    if (form.kind[x] === ARRAY) {
      if (form.tmpl[x].template[form.local[x]] !== null)
        for (const item of form.items[x]!) collect(resolveLiveItem(form, item));
      return;
    }
    if (form.kind[x] !== OBJECT) return;
    const m = form.inst[x];
    for (const c of form.tmpl[x].children[form.local[x]]) collect(m[c]);
  };
  collect(id);
  return scope;
}
