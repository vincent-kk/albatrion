import { compareNumberLists } from '@/schema-form/core/engine/foundations/utils/compute/compareNumberLists';

import type { State } from '../../../../../../structures/state/types/state';
import { createKeeper } from '../../../../utils/ranks/createKeeper';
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
  const keepNumbers: AppliedNames = createKeeper();
  const keepPlaces = createKeeper<HandlerFiring, 'places', readonly number[]>();
  const readPlaces = (each: HandlerFiring): readonly number[] =>
    keepPlaces(each, 'places', () =>
      readHandlerPlaces(state, each.owner, keepNumbers, ranks),
    );
  const keyed = firing.map((each) => ({
    each,
    declaration: ranks.findDeclaration(
      each.owner,
      each.rule.edge,
      each.rule.contribution,
    ),
    positions: each.path.filter(
      (step): step is number => typeof step === 'number',
    ),
  }));
  keyed.sort(
    (left, right) =>
      ranks.compareLast(left.declaration, right.declaration) ||
      compareNumberLists(left.positions, right.positions) ||
      compareNumberLists(readPlaces(left.each), readPlaces(right.each)),
  );
  return keyed.map(({ each }) => each);
}
