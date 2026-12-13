import type { Aside } from '../../types/aside';
import type { Form } from '../../types/form';
import { setStored } from '../cells/setStored';
import { isSame } from '../values/isSame';
import { setHolder } from './setHolder';
import { setMembers } from '../instances/setMembers';
import { journalWrite } from '../journal/journalWrite';

/**
 * Put a set-aside subtree's sources and holders back, last recorded first.
 *
 * @param form - the mounted form; writes stored sources and holders.
 * @param aside - a record made by `admitInstance`; it is not removed from the form here.
 * @param own - whether the address's own holder (the first slot's) is restored too.
 */
export function restoreAside(form: Form, aside: Aside, own: boolean) {
  const { slots, sources, holders } = aside;
  for (let i = slots.length - 1; i >= 0; i--) {
    const slot = slots[i];
    if (!isSame(form.stored[slot], sources[i])) setStored(form, slot, sources[i]);
    if (i > 0 || own) setHolder(form, slot, holders[i]);
  }
  for (const [id, items, count] of aside.arrays ?? []) {
    journalWrite(form, form.items, id, form.items[id]);
    form.items[id] = items;
    setMembers(form, id, count);
  }
}
