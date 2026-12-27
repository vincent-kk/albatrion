import type { State } from '../../../../structures/state/types/state';
import { hasReaders } from '../queue/hasReaders';

/**
 * Tell whether something reads the output of a container now: a rule at it or around it, or a position cell there that a
 * rule reads. Nothing keeps the output of any other container while a form settles; the commit builds it.
 * @param state - The state; reads the registered readers.
 * @param id - A container an expression may read (`Graph.produced`), which this function relies on.
 * @returns Whether the output is kept. Always so in a form that compiles a recursion, whose rules register at an anchor and
 *   not at the container they read.
 */
export function isOutputRead(state: State, id: number): boolean {
  if (state.graph.hasRecursiveLayout) return true;
  for (
    let at = id;
    at >= 0 && state.template[at].produced[state.local[at]];
    at = state.parent[at]
  ) {
    if (hasReaders(state, at)) return true;
    for (const cell of state.cellReaders[state.slot[at]] ?? [])
      if (hasReaders(state, cell)) return true;
  }
  return false;
}
