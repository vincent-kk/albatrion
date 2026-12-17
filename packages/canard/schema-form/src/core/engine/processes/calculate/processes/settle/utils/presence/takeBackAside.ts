import { ASIDE } from '../../constants/journalKinds';
import type { Form } from '../../../../structures/state/types/form';
import { restoreAside } from './restoreAside';
import { journalCall } from '../journal/journalCall';

/**
 * Give the entry node type, admitted again at an address in this operation, back what an intermediate admission set
 * aside there (MODEL 84: "Readmission takes over a kept source only at the same node type"). The records are
 * removed, journaled so an abort restores them.
 *
 * @param form - the mounted form; restores sources and edits `asides`.
 * @param at - an address slot.
 */
export function takeBackAside(form: Form, at: number) {
  for (let index = form.asides.length - 1; index >= 0; index--) {
    const aside = form.asides[index];
    if (aside.at !== at) continue;
    restoreAside(form, aside, false);
    form.asides.splice(index, 1);
    journalCall(form, ASIDE, () => form.asides.splice(index, 0, aside));
  }
}
