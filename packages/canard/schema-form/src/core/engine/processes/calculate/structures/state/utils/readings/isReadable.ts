import { LEAF } from '../../../graph/constants/occurrenceKinds';
import type { FormReading } from '../../types/formReading';
import { excludesContainer } from './excludesContainer';
import { hasTypeConflict } from './hasTypeConflict';
import { matchesContainerKind } from './matchesContainerKind';

/**
 * Tell whether a field reads a source as a value of its selected kinds.
 * @param state - The state; reads the kinds of the field.
 * @param id - A field occurrence. An object reads a non-array object source (a plain one, or an opaque one it reads as
 *   itself), an array an array source and a leaf a source it can read as one of its accepted kinds.
 * @param source - The source.
 * @returns False for an absent source and for one the field cannot read.
 */
export function isReadable(
  state: FormReading,
  id: number,
  source: unknown,
): boolean {
  if (source === undefined || hasTypeConflict(state, id)) return false;
  if (state.kind[id] !== LEAF && matchesContainerKind(state.kind[id], source))
    return !excludesContainer(state, id);
  return state.readAccepted[id](state, id, source) !== undefined;
}
