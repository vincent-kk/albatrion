import type { State } from '../../../../structures/state/types/state';
import { hasReaders } from '../queue/hasReaders';

/**
 * Tell whether something reads the output of an occurrence now: a rule at it or around it, or a position cell there that a
 * rule reads. Nothing keeps the output of any other container while a form settles; the commit builds it.
 * @param state - The state; reads the registered readers.
 * @param id - Any occurrence. One no expression can read (`Graph.produced`), a leaf among them, has no output to keep.
 * @returns Whether the output is kept. Every output an expression can read is, in a form that compiles a recursion: its
 *   rules register at an anchor and not at the container they read.
 */
export function isOutputRead(state: State, id: number): boolean {
  for (
    let at = id;
    at >= 0 && state.template[at].produced[state.local[at]];
    at = state.parent[at]
  ) {
    if (state.graph.hasRecursiveLayout || hasReaders(state, at)) return true;
    for (const cell of state.cellReaders[state.slot[at]] ?? [])
      if (hasReaders(state, cell)) return true;
  }
  return false;
}
