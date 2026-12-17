import { ASIDE } from '../../constants/journalKinds';
import type { Aside } from '../../../../structures/state/types/aside';
import type { State } from '../../../../structures/state/types/state';
import { dropAside } from './dropAside';
import { setAside } from './setAside';
import { setHolder } from './setHolder';
import { takeBackAside } from './takeBackAside';
import { journalCall } from '../journal/journalCall';

/**
 * Admit an instance at its address (MODEL line 84). A different node type than the slot's holder at operation entry
 * is the departure without retention of the old instance and the entry of a fresh one, which takes only the portion
 * this operation supplied, else nothing; the old subtrees are set aside and recorded. The same node type takes back
 * what an intermediate admission set aside.
 *
 * @param state - the mounted form; sets the slot's holder, may set aside sources and push an aside record, journaled.
 * @param id - a live occurrence id that is becoming live at its address.
 */
export function admitInstance(state: State, id: number) {
  const at = state.slot[id];
  // The comparison is with the holder at operation entry, not one an intermediate admission set.
  const held =
    state.holderOp[at] >= state.baselineOp
      ? state.holderEntry[at]
      : state.holder[at];
  const ntype = state.template[id].ntype[state.local[id]];
  const before = state.holder[at];
  setHolder(state, at, ntype);
  if (held < 0 || held === ntype) return takeBackAside(state, at);
  const graph = state.template[id];
  const local = state.local[id];
  const mu = state.instanceMap[id];
  const list = [...(graph.twinsBefore[local] ?? []), local, ...(graph.twinsAfter[local] ?? [])];
  const aside: Aside = { at, entering: id, entry: held, slots: [at], sources: [state.stored[at]], holders: [before] };
  for (const other of list)
    if (mu[other] !== id) setAside(state, mu[other], false, aside);
  setAside(state, id, true, aside);
  state.asides.push(aside);
  journalCall(state, ASIDE, () => dropAside(state, aside));
}
