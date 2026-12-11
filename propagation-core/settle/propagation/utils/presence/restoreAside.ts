import type { Aside } from '../../types/aside';
import type { Form } from '../../types/form';
import { setStored } from '../cells/setStored';
import { isSame } from '../values/isSame';
import { setHolder } from './setHolder';

/**
 * Put a set-aside subtree's sources and holders back, last recorded first.
 *
 * @param form - the mounted form; writes stored sources and holders.
 * @param aside - a record made by `admitInstance`; it is not removed from the form here.
 * @param own - whether the address's own holder (the first triple) is restored too.
 */
export function restoreAside(form: Form, aside: Aside, own: boolean) {
  const s = aside.saved;
  for (let i = s.length - 3; i >= 0; i -= 3) {
    const slot = s[i] as number;
    if (!isSame(form.stored[slot], s[i + 1])) setStored(form, slot, s[i + 1]);
    if (i > 0 || own) setHolder(form, slot, s[i + 2] as number);
  }
}
