import type { Form } from '../../../../../structures/state/types/form';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { SUPPLIED_RECURSIVE_DEPTH } from '../../../constants/suppliedRecursiveDepth';
import { isEligible } from '../isEligible';

/**
 * Tell whether a field is live (MODEL 110, selection: an eligible declaration within its parent's admitted shape admits
 * the field): its parent is live, its own declaration is eligible, and no twin declared before it at its address is
 * eligible, so the first selected declaration supplies the field.
 * @param form - The mounted form; reads `live` and the solved gate values.
 * @param graph - The template graph that declares the field.
 * @param local - The field's local index in `T`.
 * @param instanceMap - The field's instance map, from local index to occurrence id.
 * @param up - The field's parent occurrence, or a negative id at the root.
 * @returns Whether the field is live.
 */
export function isLiveAt(
  form: Form,
  graph: Graph,
  local: number,
  instanceMap: number[],
  up: number,
): boolean {
  if (form.graph.hasRecursiveLayout && form.depth[instanceMap[local]] > SUPPLIED_RECURSIVE_DEPTH) return false;
  const routes = form.template[up]?.sourceRoutes?.get(form.local[up]);
  const denied = routes?.admitsChild(form.stored[form.slot[up]], form.kind[up], form.pos[instanceMap[local]]) === false;
  let on = (up < 0 || form.live[up] && !denied) && isEligible(form, graph, local, instanceMap);
  const before = graph.twinsBefore[local];
  if (on && before !== null)
    for (let beforeIndex = 0; beforeIndex < before.length; beforeIndex++)
      if (isEligible(form, graph, before[beforeIndex], instanceMap)) on = false;
  return on;
}
