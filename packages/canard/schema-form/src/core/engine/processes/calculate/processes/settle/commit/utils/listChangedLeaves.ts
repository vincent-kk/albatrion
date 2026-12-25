import { isSameValueZero } from '@winglet/common-utils/lib';

import { ARRAY, FLAG, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { isSameOutput } from '../../../../structures/state/utils/values/isSameOutput';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * List the changed non-container occurrences whose published value the commit replaces:
 * every flag, and every leaf whose solved value differs from its published one. A value re-copied with equal
 * content keeps its published object and is not listed.
 * @param state - The mounted state at commit. Reads `kind` and `published`; sets `solved` of a re-copied equal value
 * back to its published object.
 * @param changed - The occurrences the operation changed (`state.changed`).
 * @param count - The number of entries of `changed` to read.
 * @returns A new list of the occurrences to publish, in `changed` order.
 */
export function listChangedLeaves(
  state: State,
  changed: readonly number[],
  count: number,
): number[] {
  const notify: number[] = [];
  for (let index = 0; index < count; index++) {
    const id = changed[index];
    if (state.kind[id] === OBJECT || state.kind[id] === ARRAY) continue;
    if (state.kind[id] === FLAG) notify.push(id);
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
    }
  }
  return notify;
}
