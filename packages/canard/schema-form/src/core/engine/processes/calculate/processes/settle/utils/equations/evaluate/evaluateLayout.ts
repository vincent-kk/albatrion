import { THREW } from '../../../constants/threw';
import type { State } from '../../../../../structures/state/types/state';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { evaluate } from '../evaluate';

/** Keep an explicitly loaded extent after evaluating its calculated container. */
export function evaluateLayout(state: State, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  const isProtected = state.loading && state.injections?.loadedContainers.has(id);
  const result = evaluate(state, id, consumed, graph, local);
  return result !== THREW && isProtected
    ? state.stored[state.slot[id]]
    : result;
}
