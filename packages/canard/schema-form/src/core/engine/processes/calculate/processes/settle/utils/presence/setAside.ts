import { ARRAY, OBJECT } from '../../../../structures/graph/constants/occurrenceKinds';
import type { Aside } from '../../../../structures/state/types/aside';
import type { Form } from '../../../../structures/state/types/form';
import { setHolder } from './setHolder';
import { journalWrite } from '../journal/journalWrite';
import { setAsideItems } from './setAside/setAsideItems';

/**
 * Set aside the slots under an occurrence (and its own when `self`), keeping what this operation supplied: each
 * descendant slot is recorded in `aside` with its source and holder before it reads ⊥ with no holder. Source and
 * holder changes are journaled.
 *
 * @param form - the mounted form; clears stored sources and holders.
 * @param id - an occurrence id whose slot and descendants are set aside.
 * @param self - whether `id`'s own slot is cleared (unless this operation supplied it).
 * @param aside - the record the slots are appended to.
 */
export function setAside(
  form: Form,
  id: number,
  self: boolean,
  aside: Aside,
) {
  const at = form.slot[id];
  if (self && !form.supplied.has(at)) {
    journalWrite(form, form.stored, at, form.stored[at]);
    form.markSource(form, at);
    form.stored[at] = undefined;
  }
  const selected = form.template[aside.entering].selections?.has(form.local[aside.entering]);
  if (form.kind[id] === ARRAY && selected) return setAsideItems(form, id, aside);
  if (form.kind[id] !== OBJECT) return;
  const template = form.template[id];
  const instanceMap = form.instanceMap[id];
  const children = template.children[form.local[id]];
  for (let childIndex = 0; childIndex < children.length; childIndex++) {
    const child = instanceMap[children[childIndex]];
    const slot = form.slot[child];
    aside.slots.push(slot);
    aside.sources.push(form.stored[slot]);
    aside.holders.push(form.holder[slot]);
    if (!selected || !form.supplied.has(slot)) setHolder(form, slot, -1);
    setAside(form, child, true, aside);
  }
}
