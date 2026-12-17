import { LEAF } from '../../../../structures/graph/constants/occurrenceKinds';
import { THREW } from '../../constants/threw';
import type { State } from '../../../../structures/state/types/state';
import { setStored } from '../../utils/cells/setStored';
import { verify } from './verify';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Stores the result of an evaluation that found `d` stale on `c` (MODEL 208, 220, 84). A normal return makes `c`
 * its key, verifies `d` and, for a derived field, stores the raw value when it differs (marking the source). A throw
 * keeps a derived field's held value and key (208) and leaves a flag or gate without a reusable result (220).
 * Journals `key` and the stored source.
 * @param state - The mounted state.
 * @param occurrence - A derived field, flag or gate just evaluated.
 * @param consumed - The facts it was evaluated on, in read order.
 * @param raw - The result of `evaluate`, or THREW.
 */
export function store(state: State, occurrence: number, consumed: unknown[], raw: unknown) {
  if (raw === THREW) {
    if (state.kind[occurrence] === LEAF || state.key[occurrence] === undefined) return;
    journalWrite(state, state.key, occurrence, state.key[occurrence]);
    state.key[occurrence] = undefined;
    return;
  }
  journalWrite(state, state.key, occurrence, state.key[occurrence]);
  state.key[occurrence] = consumed;
  verify(state, occurrence);
  if (state.kind[occurrence] !== LEAF) return;
  const at = state.slot[occurrence];
  if (!Object.is(raw, state.stored[at])) setStored(state, at, raw);
}
