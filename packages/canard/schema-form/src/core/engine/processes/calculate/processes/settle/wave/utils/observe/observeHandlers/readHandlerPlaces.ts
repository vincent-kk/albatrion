import type { Standing } from '../../../../../../../../foundations/utils/ranks/standing';
import type { HandlerOrder } from '../../../../../../structures/contract/types/handlerOrder';
import type { State } from '../../../../../../structures/state/types/state';
import { readChildPosition } from '../../../../../../structures/state/utils/address/readChildPosition';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import type { createKeeper } from '../../../../utils/ranks/createKeeper';
import type { RankReader } from '../../../../utils/ranks/createRankReader';
import { orderAppliedNames } from './readHandlerPlaces/orderAppliedNames';

/**
 * Keeps the numbers of the child names of the objects whose declarations their place orders, for the handlers of one wave. Objects
 * whose declarations stand the same share them.
 */
export type AppliedNames = ReturnType<
  typeof createKeeper<
    ReadonlyMap<number, Standing>,
    HandlerOrder,
    ReadonlyMap<string, number>
  >
>;

/**
 * Read where a field stands among the handlers of one rank, from the root to the field. The first applied declaration of a
 * name gives its place, so a fragment that does not apply cannot move a field.
 * @param state - The state at the start of the wave.
 * @param id - A field with a handler.
 * @param keepNumbers - Keeps the numbers given in this wave so far; gains those of the objects around the field.
 * @param ranks - Reads where declarations stand.
 * @returns One number per level; a prefix precedes its descendants.
 */
export function readHandlerPlaces(
  state: State,
  id: number,
  keepNumbers: AppliedNames,
  ranks: RankReader,
): number[] {
  const places: number[] = [];
  for (let at = id; state.parent[at] >= 0; at = state.parent[at]) {
    const up = state.parent[at];
    const order = state.template[up].handlerOrder?.get(state.local[up]);
    const name = state.template[at].key[state.local[at]];
    const named = order?.get(name);
    const plan = named && state.template[up].selections?.get(state.local[up]);
    if (plan?.walk) {
      const { contributions, walk } = plan;
      const standings = ranks.readNames(state.instanceMap[up], {
        // A name comes by the ways that give children, which need not be those that give settings.
        walk: walk.givingWalks?.object ?? walk,
        contributions,
      });
      const numbers = keepNumbers(standings, order!, () =>
        orderAppliedNames(order!, contributions, standings),
      );
      places.push(numbers.get(name) ?? readChildPosition(state, at));
      continue;
    }
    const applied = named && readSelection(state, up)?.selections;
    const first = applied
      ? named.find(({ owner }) => applied.includes(owner))
      : named?.[0];
    places.push(first ? first.place : readChildPosition(state, at));
  }
  return places.reverse();
}
