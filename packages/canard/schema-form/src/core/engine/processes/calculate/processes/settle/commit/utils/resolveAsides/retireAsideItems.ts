import type { Aside } from '../../../../../structures/state/types/aside';
import type { Form } from '../../../../../structures/state/types/form';
import { retireItem } from '../../../utils/instances/retireItem';

/**
 * End superseded child item lifetimes when the commit chooses another owning type.
 * @param form - The settled core form.
 * @param aside - The sources and membership of the replaced owner.
 */
export function retireAsideItems(form: Form, aside: Aside): void {
  for (const [, items] of aside.arrays ?? [])
    for (const item of items) retireItem(form, item);
}
