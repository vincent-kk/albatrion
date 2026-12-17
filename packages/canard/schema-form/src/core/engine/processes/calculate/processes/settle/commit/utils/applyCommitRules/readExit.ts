import type { State } from '../../../../../structures/state/types/state';
import type { SelectedExit } from '../../../../../structures/graph/types/selection';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Read the exit settings of a departing field at the preceding boundary.
 * @param state - The settled state with any captured exit settings.
 * @param id - The departing occurrence, or -1 for the form's fallback.
 * @returns Its selected unset control and replacement.
 */
export function readExit(state: State, id: number): SelectedExit {
  if (id < 0) return { unset: state.unsetOnInactive, inactiveValue: undefined };
  const graph = state.template[id];
  const local = state.local[id];
  if (graph.selections?.has(local)) {
    const selected = state.exitAtBase?.get(id) ?? readSelection(state, id)?.exit;
    if (selected) return selected;
  }
  return { unset: graph.unset[local], inactiveValue: graph.hasInactiveValue[local] ? graph.inactiveValue[local] : undefined };
}
