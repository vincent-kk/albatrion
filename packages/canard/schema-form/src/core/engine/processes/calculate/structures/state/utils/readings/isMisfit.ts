import { LEAF } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { hasTypeConflict } from './hasTypeConflict';
import { isNullVacancy } from './isNullVacancy';
import { isReadable } from './isReadable';

/**
 * Tell whether a field is a misfit: live, with a stored source that it cannot read (`isReadable`). A `null` that stands
 * for a vacant item is none (`isNullVacancy`). Declarations without a type in common read no source.
 * @param state - The state; reads liveness, kinds, the stored source and the accepted kinds.
 * @param id - An occurrence id.
 */
export function isMisfit(state: FormReading, id: number): boolean {
  const source = state.stored[state.slot[id]];
  if (!state.live[id] || source === undefined || isReadable(state, id, source))
    return false;
  return (
    state.kind[id] !== LEAF ||
    hasTypeConflict(state, id) ||
    !isNullVacancy(state, id)
  );
}
