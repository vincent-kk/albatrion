import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { relive } from '../../utils/presence/relive';

/**
 * Reconcile the declared children of changed source-dependent containers at the next Solve (MODEL 110, 276).
 * @param state - The working sources and the reached projection coordinates.
 */
export function reliveSourceChildren(state: State): void {
  for (const id of state.injections!.dirty) {
    if (!state.live[id] || (state.kind[id] !== OBJECT && state.kind[id] !== ARRAY)) continue;
    const template = state.template[id];
    const local = state.local[id];
    const routes = template.sourceRoutes?.get(local);
    if (!routes) continue;
    const { isMixed } = routes;
    if (state.kind[id] === OBJECT || isMixed)
      for (const child of template.children[local]) relive(state, state.instanceMap[id][child]);
    if (state.kind[id] === ARRAY || isMixed)
      for (const child of state.items[id]!) relive(state, child);
  }
}
