import type { State } from '../../../../structures/state/types/state';
import { isOutputRead } from '../outputs/isOutputRead';
import { markAncestorRules } from '../queue/markAncestorRules';
import { listChanged } from './listChanged';

/**
 * Record that an occurrence's read value changed: list it for the commit and let the kept output of the container it is,
 * or lies in, be published again.
 * @param state - The state; the container may join `publishQueue`.
 * @param id - An occurrence whose value was just written.
 */
export function markChanged(state: State, id: number) {
  state.injections?.dirty.add(id);
  if (state.graph.hasContainerInjections) markAncestorRules(state, id);
  listChanged(state, id);
  // Readers of a container see a change only if its published output differs.
  if (state.template[id].produced[state.local[id]]) {
    if (isOutputRead(state, id)) state.work.publishQueue.add(id);
    return;
  }
  const up = state.parent[id];
  if (
    up >= 0 &&
    state.template[up].produced[state.local[up]] &&
    isOutputRead(state, up)
  )
    state.work.publishQueue.add(up);
}
