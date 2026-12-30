import { compareNumberLists } from '@/schema-form/core/engine/foundations/utils/compute/compareNumberLists';

import type { State } from '../../../../../../structures/state/types/state';
import { createRankReader } from '../../../../utils/ranks/createRankReader';
import type { HandlerFiring } from '../../../types/handlerFiring';
import { type AppliedNames, readHandlerPlaces } from './readHandlerPlaces';

/**
 * Order the handlers of one wave: by the rank of the declaration at its place, then by the item positions of the field from
 * the outermost array inwards, then by the place of the field among the handlers of one rank. The order decides which of
 * several writes to one address wins. One handler alone needs none: telling where a declaration stands walks every level around it,
 * and a recursion can run one handler on each level in a wave of its own.
 * @param state - The state at the start of the wave.
 * @param firing - The handlers in any order.
 * @returns A new list.
 */
export function orderFirings(
  state: State,
  firing: readonly HandlerFiring[],
): HandlerFiring[] {
  if (firing.length < 2) return [...firing];
  // It serves the whole wave, which decides nothing while its handlers are ordered.
  const ranks = createRankReader(state);
  const numbered: AppliedNames = new Map();
  const keyed = firing.map((each) => ({
    each,
    rank: ranks.readRank(
      each.owner,
      each.rule.edge,
      each.rule.contribution,
      'last',
    ),
    positions: each.path.filter(
      (step): step is number => typeof step === 'number',
    ),
    places: readHandlerPlaces(state, each.owner, numbered, ranks),
  }));
  keyed.sort(
    (left, right) =>
      compareNumberLists(left.rank, right.rank) ||
      compareNumberLists(left.positions, right.positions) ||
      compareNumberLists(left.places, right.places),
  );
  return keyed.map(({ each }) => each);
}
