import type { Aside } from '../../../../structures/state/types/aside';
import type { State } from '../../../../structures/state/types/state';

/**
 * Remove a set-aside record from the form without restoring its sources.
 *
 * @param state - the mounted form; edits `asides`.
 * @param aside - a record of `state.asides`; an absent record is ignored.
 */
export function dropAside(state: State, aside: Aside) {
  const foundIndex = state.asides.indexOf(aside);
  if (foundIndex >= 0) state.asides.splice(foundIndex, 1);
}
