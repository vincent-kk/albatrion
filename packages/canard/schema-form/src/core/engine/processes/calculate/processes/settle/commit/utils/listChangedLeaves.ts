import { isSameValueZero } from '@winglet/common-utils/lib';

import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import { IS_PRESENTATION } from '../../../../structures/graph/constants/presentationKinds';
import type { State } from '../../../../structures/state/types/state';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * List the changed non-container occurrences whose published value the commit replaces:
 * every presentation rule, and every leaf whose solved value differs from its published one. A value re-copied with equal
 * content keeps its published object and is not listed.
 * @param state - The mounted state at commit. Reads `changedOccurrences`, `kind` and `published`; sets `solved` of a re-copied equal value
 * back to its published object, and `published` to a zero of the other sign.
 * @returns A new list of the occurrences to publish, in `changedOccurrences` order.
 */
export function listChangedLeaves(state: State): number[] {
  const { changedOccurrences } = state;
  const notify: number[] = [];
  for (let index = 0; index < changedOccurrences.length; index++) {
    const id = changedOccurrences[index];
    if (state.kind[id] === OBJECT || state.kind[id] === ARRAY) continue;
    if (IS_PRESENTATION[state.kind[id]]) notify.push(id);
    else if (!isSameValueZero(state.published[id], state.solved[id])) {
      const solvedValue = state.solved[id];
      if (
        solvedValue !== null &&
        typeof solvedValue === 'object' &&
        isSameOutput(state.published[id], solvedValue)
      ) {
        journalWrite(state, 'solved', id);
        state.solved[id] = state.published[id];
      } else notify.push(id);
    } else if (!Object.is(state.published[id], state.solved[id])) {
      // A zero of the other sign is no change to tell, but the containers take it from here.
      journalWrite(state, 'published', id);
      state.published[id] = state.solved[id];
    }
  }
  return notify;
}
