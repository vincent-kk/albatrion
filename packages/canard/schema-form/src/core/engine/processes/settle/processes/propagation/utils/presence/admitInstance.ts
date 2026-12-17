import { ASIDE } from '../../constants/journalKinds';
import type { Aside } from '../../../../structures/state/types/aside';
import type { Form } from '../../../../structures/state/types/form';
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
 * @param form - the mounted form; sets the slot's holder, may set aside sources and push an aside record, journaled.
 * @param id - a live occurrence id that is becoming live at its address.
 */
export function admitInstance(form: Form, id: number) {
  const at = form.slot[id];
  // The comparison is with the holder at operation entry, not one an intermediate admission set.
  const held =
    form.holderOp[at] >= form.baselineOp
      ? form.holderEntry[at]
      : form.holder[at];
  const ntype = form.template[id].ntype[form.local[id]];
  const before = form.holder[at];
  setHolder(form, at, ntype);
  if (held < 0 || held === ntype) return takeBackAside(form, at);
  const graph = form.template[id];
  const local = form.local[id];
  const mu = form.instanceMap[id];
  const list = [...(graph.twinsBefore[local] ?? []), local, ...(graph.twinsAfter[local] ?? [])];
  const aside: Aside = { at, entering: id, entry: held, slots: [at], sources: [form.stored[at]], holders: [before] };
  for (const other of list)
    if (mu[other] !== id) setAside(form, mu[other], false, aside);
  setAside(form, id, true, aside);
  form.asides.push(aside);
  journalCall(form, ASIDE, () => dropAside(form, aside));
}
