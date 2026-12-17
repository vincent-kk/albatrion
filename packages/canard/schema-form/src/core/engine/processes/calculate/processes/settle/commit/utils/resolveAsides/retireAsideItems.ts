import type { Aside } from '../../../../../structures/state/types/aside';
import type { State } from '../../../../../structures/state/types/state';
import { retireItem } from '../../../utils/instances/retireItem';

/**
 * End superseded child item lifetimes when the commit chooses another owning type.
 * @param state - The settled core state.
 * @param aside - The sources and membership of the replaced owner.
 */
export function retireAsideItems(state: State, aside: Aside): void {
  for (const [, items] of aside.arrays ?? [])
    for (const item of items) retireItem(state, item);
}
