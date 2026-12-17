import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../../utils/journal/journalWrite';

/**
 * Records that the result of `d` is verified for its reads in this revision (MODEL 208, 220), so it is not listed as
 * pending. Journals `verifiedAt` with the key.
 * @param state - The mounted state.
 * @param occurrence - A derived field, flag, gate or loop member whose kept or new result matches its reads.
 */
export function verify(state: State, occurrence: number) {
  journalWrite(state, state.verifiedAt, occurrence, state.verifiedAt[occurrence]);
  state.verifiedAt[occurrence] = state.revision;
}
