import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Tell whether a declaration that a selection chose now states a presentation rule.
 * @param state - The settled state.
 * @param id - A rule of a field whose declarations a selection chooses.
 * @returns False as well while the field is hidden.
 */
export function isSelectedFlag(state: State, id: number): boolean {
  const local = state.local[id];
  const owner = findLiveTwin(
    state,
    state.instanceMap[id][state.template[id].owner[local]],
  );
  return (
    owner >= 0 &&
    readSelection(state, owner)?.flagCells.includes(local) === true
  );
}
