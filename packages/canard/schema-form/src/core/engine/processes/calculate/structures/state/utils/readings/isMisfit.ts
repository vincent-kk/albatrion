import { LEAF } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { excludesContainer } from './excludesContainer';
import { hasTypeConflict } from './hasTypeConflict';
import { isNullVacancy } from './isNullVacancy';
import { matchesContainerKind } from './matchesContainerKind';

/**
 * Tell whether a field is a misfit: live, with a stored source that its selected kinds cannot read. A
 * `null` that stands for a vacant item is none (`isNullVacancy`). Declarations without a type in common read no source.
 * @param state - The state; reads liveness, kinds, the stored source and the accepted kinds.
 * @param id - An occurrence id. An object needs a non-array object source (a plain one, or an opaque one it reads as
 *   itself), an array an array source and a leaf a source it can read as one of its accepted kinds.
 */
export function isMisfit(state: FormReading, id: number): boolean {
  const storedValue = state.stored[state.slot[id]];
  if (!state.live[id] || storedValue === undefined) return false;
  if (hasTypeConflict(state, id)) return true;
  const kind = state.kind[id];
  if (kind !== LEAF && matchesContainerKind(kind, storedValue))
    return excludesContainer(state, id);
  return (
    (kind !== LEAF || !isNullVacancy(state, id)) &&
    state.readAccepted[id](state, id, storedValue) === undefined
  );
}
