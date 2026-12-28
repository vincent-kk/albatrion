import type { State } from '../../../../../../structures/state/types/state';
import type { InactiveOwner } from '../../../../../../structures/state/types/inactiveState';
import { readChildPosition } from '../../../../../../structures/state/utils/address/readChildPosition';
import { findPlace } from '../../../../utils/lifetimes/findPlace';
import { sortByPosition } from '../../../../utils/lifetimes/sortByPosition';

/**
 * Keep the children that have a block in layout order. A few new ones are looked up among the others; many of them, or a
 * list whose rows moved, are ordered anew.
 * @param state - The committed layout.
 * @param owner - The object or array the children belong to.
 * @param order - The children that had a block, in the layout before; edited in place, as `blocks` is.
 * @param blocks - The blocks after the update.
 * @param added - The children that had none before.
 * @returns `order`.
 */
export function placeBlocks(
  state: State, owner: number, order: InactiveOwner['order'], blocks: InactiveOwner['blocks'], added: readonly number[],
): InactiveOwner['order'] {
  let kept = 0;
  for (const child of order) if (blocks.has(child)) order[kept++] = child;
  order.length = kept;
  const readPosition = (child: number) => readChildPosition(state, child);
  if (state.itemsAt[owner] === state.operation || added.length * 4 > kept) {
    for (const child of added) order.push(child);
    sortByPosition(order, readPosition);
    return order;
  }
  for (const child of added) order.splice(findPlace(order, readPosition, readPosition(child)), 0, child);
  return order;
}
