import { LEAF } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { hasTypeConflict } from '../../../../../structures/state/utils/readings/hasTypeConflict';
import { matchesContainerKind } from '../../../../../structures/state/utils/readings/matchesContainerKind';

/**
 * Tell whether a field reads a source as a value of its selected kinds.
 * @param state - The state; reads the kinds of the field.
 * @param id - A field occurrence.
 * @param source - The source.
 * @returns False for an absent source and for one the field cannot read.
 */
export function isReadable(state: State, id: number, source: unknown): boolean {
  if (source === undefined || hasTypeConflict(state, id)) return false;
  if (state.kind[id] !== LEAF && matchesContainerKind(state.kind[id], source))
    return !excludesContainer(state, id);
  return state.readAccepted[id](state, id, source) !== undefined;
}
