import type { State } from '../../../../../../structures/state/types/state';
import { readChildPosition } from '../../../../../../structures/state/utils/address/readChildPosition';
import { readSelection } from '../../../../../../structures/state/utils/selections/readSelection';
import type { RankReader } from '../../../../utils/ranks/createRankReader';
import { orderAppliedNames } from './readHandlerPlaces/orderAppliedNames';

/** The numbers of the child names of each object whose declarations its place orders, for the handlers of one wave. */
export type AppliedNames = Map<number, ReadonlyMap<string, number>>;

/**
 * Read where a field stands among the handlers of one rank, from the root to the field. The first applied declaration of a
 * name gives its place, so a fragment that does not apply cannot move a field.
 * @param state - The state at the start of the wave.
 * @param id - A field with a handler.
 * @param numbered - The objects numbered in this wave so far; gains those around the field.
 * @param ranks - Reads where declarations stand.
 * @returns One number per level; a prefix precedes its descendants.
 */
export function readHandlerPlaces(
  state: State,
  id: number,
  numbered: AppliedNames,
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
      const numbers =
        numbered.get(up) ?? orderAppliedNames(state, up, order!, plan, ranks);
      numbered.set(up, numbers);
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
