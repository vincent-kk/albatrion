import { ASIDE } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';
import { restoreAside } from './restoreAside';
import { journalCall } from '../journal/journalCall';

/**
 * Give the entry node type, admitted again at an address in this operation, back what an intermediate admission set
 * aside there (MODEL 84: "Readmission takes over a kept source only at the same node type"). The records are
 * removed, journaled so an abort restores them.
 *
 * @param state - the mounted form; restores sources and edits `asides`.
 * @param at - an address slot.
 */
export function takeBackAside(state: State, at: number) {
  for (let index = state.asides.length - 1; index >= 0; index--) {
    const aside = state.asides[index];
    if (aside.at !== at) continue;
    restoreAside(state, aside, false);
    state.asides.splice(index, 1);
    journalCall(state, ASIDE, () => state.asides.splice(index, 0, aside));
  }
}
