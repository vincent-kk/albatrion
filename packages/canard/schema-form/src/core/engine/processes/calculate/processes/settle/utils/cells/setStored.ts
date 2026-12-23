import { isPlainObject } from '@winglet/common-utils/filter';

import { OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../structures/state/types/state';
import { findSourceLayout } from '../../../../structures/state/utils/selections/findSourceLayout';
import { clearUnplaced } from '../install/clearUnplaced';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set a slot's stored source, journaled, keeping its first-touch value for the operation.
 * @param state - The state; writes `stored` and the source-touch lists, and ends what waits below an address that holds
 *   no object now.
 * @param at - An address slot.
 * @param value - The source to store, already copied on entry.
 */
export function setStored(state: State, at: number, value: unknown) {
  const before = state.stored[at];
  if (!Object.is(before, value)) journalWrite(state, state.stored, at, before);
  state.markSource(state, at);
  state.stored[at] = value;
  if (!state.unplaced[at]) return;
  const layout = findSourceLayout(state, at);
  if (state.kind[layout] !== OBJECT || !isPlainObject(value))
    clearUnplaced(state, at);
}
