import { isSameValueZero } from '@winglet/common-utils/lib';

import type { Aside } from '../../../../structures/state/types/aside';
import type { Form } from '../../../../structures/state/types/form';
import { setStored } from '../cells/setStored';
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
  for (let index = slots.length - 1; index >= 0; index--) {
    const slot = slots[index];
    if (!isSameValueZero(form.stored[slot], sources[index])) setStored(form, slot, sources[index]);
    if (index > 0 || own) setHolder(form, slot, holders[index]);
  }
  for (const [id, items, count] of aside.arrays ?? []) {
    journalWrite(form, form.items, id, form.items[id]);
    form.items[id] = items;
    setMembers(form, id, count);
  }
}
