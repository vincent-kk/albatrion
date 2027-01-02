import { isArray } from '@winglet/common-utils/filter';

import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { findContainerPlace } from './findContainerPlace';

/**
 * Find the list of an address that holds one while another field shows it for a step. The value chooses the list in the next one
 * (`readShownSource`), so its rows are fields already, and the field that shows has no part in them.
 * @param state - The form as the wave found it; read only.
 * @param id - A live field.
 * @returns The layout of the list, or -1 where the field shows what it holds itself.
 */
export function findWaitingList(state: State, id: number): number {
  if (state.kind[id] === ARRAY || !state.selectionAt[id]) return -1;
  return isArray(state.stored[state.slot[id]])
    ? findContainerPlace(state, id, readSelection(state, id), ARRAY)
    : -1;
}
