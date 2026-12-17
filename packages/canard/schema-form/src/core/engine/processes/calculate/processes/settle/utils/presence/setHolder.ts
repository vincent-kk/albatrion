import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set the node type that holds an address slot, journaled, and remember the holder it had at operation entry.
 *
 * @param state - the mounted form; writes `holder`, `holderOp` and `holderEntry`.
 * @param at - an address slot.
 * @param ntype - a node type constant (`NT_*`), or -1 for none.
 */
export function setHolder(state: State, at: number, ntype: number) {
  if (state.holderOp[at] < state.baselineOp) {
    state.holderOp[at] = state.operation;
    state.holderEntry[at] = state.holder[at];
  }
  journalWrite(state, state.holder, at, state.holder[at]);
  state.holder[at] = ntype;
}
