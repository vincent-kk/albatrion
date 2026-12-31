import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { isReadable } from '../../../../../structures/state/utils/readings/isReadable';
import { listFields } from '../../../utils/install/listFields';

/**
 * Tell whether a field that appears has an original to return to, its own or one of a field below it.
 * @param state - The state after a layout step.
 * @param id - The field.
 */
export const keepsOriginal = (state: State, id: number): boolean =>
  isReadable(state, id, state.stored[state.slot[id]]) ||
  (state.kind[id] === OBJECT &&
    listFields(state, id).some((field) => keepsOriginal(state, field)));
