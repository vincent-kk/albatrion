import type { State } from '../../../../../structures/state/types/state';
import type { Graph } from '../../../../../structures/graph/types/graph';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { evaluate } from '../evaluate';
import { evaluateSelectedDerived } from '../selection/evaluateSelectedDerived';

/** Evaluate the derived declaration currently attached to a compiled selection field. */
export function evaluateSelected(state: State, id: number, consumed: unknown[], graph: Graph, local: number): unknown {
  if (state.manual) return state.stored[state.slot[id]];
  const derived = readSelection(state, id)?.derived;
  return derived ? evaluateSelectedDerived(state, id, derived, consumed) : evaluate(state, id, consumed, graph, local);
}
