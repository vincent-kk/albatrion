import { OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { isReadable } from '../../../../../structures/state/utils/readings/isReadable';
import { listFields } from '../../../utils/install/listFields';

/**
 * Tell whether a field that appears has an original to return to, its own or one of a field below it. What the open step stored there
 * already is a portion of the rule and no original, so the form is asked with which the wave started.
 * @param state - The state after a layout step that follows a rule.
 * @param id - The field.
 */
export const keepsOriginal = (state: State, id: number): boolean =>
  isReadable(state, id, state.snapshot.stored[state.slot[id]]) ||
  (state.kind[id] === OBJECT &&
    listFields(state, id).some((field) => keepsOriginal(state, field)));
