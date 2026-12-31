import { isPlainObject } from '@winglet/common-utils/filter';
import { getOwnProperty } from '@winglet/common-utils/object';

import { OBJECT } from '../../../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../../../structures/state/utils/selections/findLiveTwin';
import { listFields } from '../../../../../utils/install/listFields';

/**
 * Tell whether an object says nothing of a field that does not show and still keeps something. Should the field appear in this step and
 * not read what it kept, it takes what the object gives it, which is nothing, so an equal object changes the form all the same.
 * @param state - The state before the write; read only.
 * @param id - A live field.
 * @param value - What a rule gives it.
 */
export function omitsOriginal(state: State, id: number, value: unknown): boolean {
  if (state.kind[id] !== OBJECT || !isPlainObject(value)) return false;
  return listFields(state, id).some((field) => {
    const portion = getOwnProperty(
      value,
      state.template[field].key[state.local[field]],
    );
    const child = findLiveTwin(state, field);
    if (child >= 0) return omitsOriginal(state, child, portion);
    const slot = state.slot[field];
    return (
      portion === undefined &&
      (state.stored[slot] !== undefined || state.unplaced[slot] !== undefined)
    );
  });
}
