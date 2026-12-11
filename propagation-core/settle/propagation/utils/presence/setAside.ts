import { OBJECT } from '../../constants/occurrenceKinds';
import type { Form } from '../../types/form';
import { markSource } from '../cells/markSource';
import { setHolder } from './setHolder';

/**
 * Set aside the slots under an occurrence (and its own when `self`), keeping what this operation supplied: each
 * descendant slot is recorded in `saved` as [slot, source, holder] before it reads ⊥ with no holder. Source and
 * holder changes are journaled.
 *
 * @param form - the mounted form; clears stored sources and holders.
 * @param id - an occurrence id whose slot and descendants are set aside.
 * @param self - whether `id`'s own slot is cleared (unless this operation supplied it).
 * @param saved - the record to append [slot, source, holder] triples to.
 */
export function setAside(
  form: Form,
  id: number,
  self: boolean,
  saved: unknown[],
) {
  const at = form.slot[id];
  if (self && !form.supplied.has(at)) {
    form.journal.push(form.stored, at, form.stored[at]);
    markSource(form, at);
    form.stored[at] = undefined;
  }
  if (form.kind[id] !== OBJECT) return;
  const T = form.tmpl[id];
  const m = form.inst[id];
  const children = T.children[form.local[id]];
  for (let i = 0; i < children.length; i++) {
    const child = m[children[i]];
    const slot = form.slot[child];
    saved.push(slot, form.stored[slot], form.holder[slot]);
    setHolder(form, slot, -1);
    setAside(form, child, true, saved);
  }
}
