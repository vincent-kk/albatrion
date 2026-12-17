import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * The original of a place a whole write truncated (product alignWrittenArrayOrigins.ts:46-60: a position keeps its
 * original only when it lies inside both the extent before the write and the extent the operation ends with, defaults
 * included): at the end of the operation's settlement, each such place still outside its array's extent loses its
 * original, journaled; a place a default made a member again keeps it, except after a clear, which ends every place
 * it vacates (operation.ts:601-608, `endsArraySlots`).
 * @param state - The state; empties `vacated` and may clear `original` of the listed places.
 */
export function dropVacatedOriginals(state: State): void {
  if (state.vacated.length === 0) return;
  for (const place of state.vacated.splice(0))
    if ((state.clearing || state.pos[place] >= state.members[state.parent[place]]) && state.original[place] !== undefined) {
      journalWrite(state, state.original, place, state.original[place]);
      state.original[place] = undefined;
    }
}
