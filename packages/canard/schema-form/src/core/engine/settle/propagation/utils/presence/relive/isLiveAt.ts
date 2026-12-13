import type { Form } from '../../../types/form';
import type { Graph } from '../../../types/graph';
import { SUPPLIED_RECURSIVE_DEPTH } from '../../../constants/suppliedRecursiveDepth';
import { isEligible } from '../isEligible';

/**
 * Tell whether a field is live (MODEL 110, selection: an eligible declaration within its parent's admitted shape admits
 * the field): its parent is live, its own declaration is eligible, and no twin declared before it at its address is
 * eligible, so the first selected declaration supplies the field.
 * @param form - The mounted form; reads `live` and the solved gate values.
 * @param T - The template graph that declares the field.
 * @param l - The field's local index in `T`.
 * @param m - The field's instance map, from local index to occurrence id.
 * @param up - The field's parent occurrence, or a negative id at the root.
 * @returns Whether the field is live.
 */
export function isLiveAt(
  form: Form,
  T: Graph,
  l: number,
  m: number[],
  up: number,
): boolean {
  if (form.graph.hasRecursiveLayout && form.depth[m[l]] > SUPPLIED_RECURSIVE_DEPTH) return false;
  const routes = form.tmpl[up]?.sourceRoutes?.get(form.local[up]);
  const denied = routes?.admitsChild(form.stored[form.slot[up]], form.kind[up], form.pos[m[l]]) === false;
  let on = (up < 0 || form.live[up] && !denied) && isEligible(form, T, l, m);
  const before = T.twinsBefore[l];
  if (on && before !== null)
    for (let i = 0; i < before.length; i++)
      if (isEligible(form, T, before[i], m)) on = false;
  return on;
}
