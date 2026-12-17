import type { Form } from '../../../../structures/state/types/form';
import { journalWrite } from '../journal/journalWrite';

/**
 * Set the node type that holds an address slot, journaled, and remember the holder it had at operation entry.
 *
 * @param form - the mounted form; writes `holder`, `holderOp` and `holderEntry`.
 * @param at - an address slot.
 * @param ntype - a node type constant (`NT_*`), or -1 for none.
 */
export function setHolder(form: Form, at: number, ntype: number) {
  if (form.holderOp[at] < form.baselineOp) {
    form.holderOp[at] = form.operation;
    form.holderEntry[at] = form.holder[at];
  }
  journalWrite(form, form.holder, at, form.holder[at]);
  form.holder[at] = ntype;
}
