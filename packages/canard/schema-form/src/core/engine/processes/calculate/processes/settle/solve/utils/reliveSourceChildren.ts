import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../structures/state/types/form';
import { relive } from '../../utils/presence/relive';

/**
 * Reconcile the declared children of changed source-dependent containers at the next Solve (MODEL 110, 276).
 * @param form - The working sources and the reached projection coordinates.
 */
export function reliveSourceChildren(form: Form): void {
  for (const id of form.injections!.dirty) {
    if (!form.live[id] || (form.kind[id] !== OBJECT && form.kind[id] !== ARRAY)) continue;
    const template = form.template[id];
    const local = form.local[id];
    const routes = template.sourceRoutes?.get(local);
    if (!routes) continue;
    const { isMixed } = routes;
    if (form.kind[id] === OBJECT || isMixed)
      for (const child of template.children[local]) relive(form, form.instanceMap[id][child]);
    if (form.kind[id] === ARRAY || isMixed)
      for (const child of form.items[id]!) relive(form, child);
  }
}
