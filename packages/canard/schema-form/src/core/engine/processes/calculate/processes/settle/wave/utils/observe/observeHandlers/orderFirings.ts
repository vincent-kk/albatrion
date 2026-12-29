import { compareNumberLists } from '@/schema-form/core/engine/foundations/utils/compute/compareNumberLists';

import type { State } from '../../../../../../structures/state/types/state';
import type { RankReader } from '../../../../utils/ranks/createRankReader';
import type { HandlerFiring } from '../../../types/handlerFiring';
import { type AppliedNames, readHandlerPlaces } from './readHandlerPlaces';

/**
 * Order the handlers of one wave: by the rank of the declaration at its place, then by the item positions of the field from
 * the outermost array inwards, then by the place of the field among the handlers of one rank. The order decides which of
 * several writes to one address wins.
 * @param state - The state at the start of the wave.
 * @param firing - The handlers in any order.
 * @param ranks - Reads where declarations stand while the wave decides nothing.
 * @returns A new list.
 */
export function orderFirings(
  state: State,
  firing: readonly HandlerFiring[],
  ranks: RankReader,
): HandlerFiring[] {
  if (firing.length < 2) return [...firing];
  const numbered: AppliedNames = new Map();
  const keyed = firing.map((each) => ({
    each,
    positions: each.path.filter(
      (step): step is number => typeof step === 'number',
    ),
    places: readHandlerPlaces(state, each.owner, numbered, ranks),
  }));
  keyed.sort(
    (left, right) =>
      compareNumberLists(left.each.rank, right.each.rank) ||
      compareNumberLists(left.positions, right.positions) ||
      compareNumberLists(left.places, right.places),
  );
  return keyed.map(({ each }) => each);
}
