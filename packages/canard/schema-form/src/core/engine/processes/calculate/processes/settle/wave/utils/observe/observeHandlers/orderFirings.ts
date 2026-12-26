import { compareNumberLists } from '@/schema-form/core/engine/foundations/utils/compute/compareNumberLists';

import type { State } from '../../../../../../structures/state/types/state';
import { readRecursiveLayoutKey } from '../../../../../../structures/state/utils/address/readRecursiveLayoutKey';
import type { HandlerFiring } from '../../../types/handlerFiring';

/**
 * Order the handlers of one wave: by the authored rank of the declaration, then by the item positions of the field from
 * the outermost array inwards, then by layout. The order decides which of several writes to one address wins.
 * @param state - The state at the start of the wave.
 * @param firing - The handlers in any order.
 * @returns A new list.
 */
export function orderFirings(
  state: State,
  firing: readonly HandlerFiring[],
): HandlerFiring[] {
  if (firing.length < 2) return [...firing];
  const keyed = firing.map((each) => ({
    each,
    positions: each.path.filter(
      (step): step is number => typeof step === 'number',
    ),
    layout: readRecursiveLayoutKey(state, each.owner),
  }));
  keyed.sort(
    (left, right) =>
      left.each.rule.rank - right.each.rule.rank ||
      compareNumberLists(left.positions, right.positions) ||
      compareNumberLists(left.layout, right.layout),
  );
  return keyed.map(({ each }) => each);
}
