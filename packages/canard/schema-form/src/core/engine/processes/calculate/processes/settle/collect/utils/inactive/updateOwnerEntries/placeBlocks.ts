import type { State } from '../../../../../../structures/state/types/state';
import type { InactiveOwner } from '../../../../../../structures/state/types/inactiveState';
import { readChildPosition } from '../../../../../../structures/state/utils/address/readChildPosition';
import { findPlace } from '../../../../utils/lifetimes/findPlace';

/**
 * Keep the children that have a block in layout order. Only those whose block came or went are looked up; a list whose
 * rows moved is ordered anew.
 * @param state - The committed layout.
 * @param owner - The object or array the children belong to.
 * @param order - The children that had a block, in the layout before; edited in place, as `blocks` is.
 * @param blocks - The blocks after the update.
 * @param children - The children whose block may have changed.
 * @returns `order`.
 */
export function placeBlocks(
  state: State, owner: number, order: InactiveOwner['order'], blocks: InactiveOwner['blocks'], children: ReadonlySet<number>,
): InactiveOwner['order'] {
  const readPosition = (child: number) => readChildPosition(state, child);
  if (state.itemsAt[owner] === state.operation) {
    const places = new Map(Array.from(blocks.keys(), (child) => [child, readPosition(child)]));
    order.length = 0;
    for (const child of [...places.keys()].sort((left, right) => places.get(left)! - places.get(right)!)) order.push(child);
    return order;
  }
  for (const child of children) {
    const index = findPlace(order, readPosition, readPosition(child));
    const isPlaced = order[index] === child;
    if (isPlaced && !blocks.has(child)) order.splice(index, 1);
    else if (!isPlaced && blocks.has(child)) order.splice(index, 0, child);
  }
  return order;
}
