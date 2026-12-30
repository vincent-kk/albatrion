import { compareNumberLists } from '@/schema-form/core/engine/foundations/utils/compute/compareNumberLists';

import type { HandlerOrder } from '../../../../../../../structures/contract/types/handlerOrder';
import type { SelectionPlan } from '../../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../../structures/state/types/state';
import type { RankReader } from '../../../../../utils/ranks/createRankReader';

/**
 * Number the child names of an object where its declarations stand to each other as its place says: by the order they are
 * written, then by the position of the name in its own `properties`, then the target of a `$ref` before its place.
 * @param state - The state at the start of the wave.
 * @param object - The object.
 * @param order - The names, with the declarations that give them.
 * @param plan - The declarations of the object, and the ways to them.
 * @param ranks - Reads where the declarations stand.
 * @returns A number for each name an applied declaration gives; its first place counts.
 */
export function orderAppliedNames(
  state: State,
  object: number,
  order: HandlerOrder,
  { contributions, walk }: SelectionPlan,
  { readNames }: RankReader,
): ReadonlyMap<string, number> {
  const standings = readNames(state.instanceMap[object], {
    // A name comes by the ways that give children, which need not be those that give settings.
    walk: walk!.giving?.object ?? walk!,
    contributions,
  });
  const names = [...order].flatMap(([name, places]) =>
    places.flatMap(({ owner, index }) => {
      const node = contributions.findIndex(({ input }) => input === owner);
      const standing = standings.get(node);
      return standing ? [{ name, index, ...standing }] : [];
    }),
  );
  names.sort(
    (left, right) =>
      compareNumberLists(left.rank, right.rank) ||
      left.index - right.index ||
      compareNumberLists(right.depths, left.depths),
  );
  const numbers = new Map<string, number>();
  for (const { name } of names)
    if (!numbers.has(name)) numbers.set(name, numbers.size);
  return numbers;
}
