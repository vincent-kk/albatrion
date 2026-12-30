import { compareNumberLists } from '@/schema-form/core/engine/foundations/utils/compute/compareNumberLists';

import type { Standing } from '@/schema-form/core/engine/foundations/utils/ranks/standing';

import type { HandlerOrder } from '../../../../../../../structures/contract/types/handlerOrder';
import type { SelectionPlan } from '../../../../../../../structures/graph/types/selection';

/**
 * Number the child names of an object where its declarations stand to each other as its place says: by the order they are
 * written, then by the position of the name in its own `properties`, then the target of a `$ref` before its place.
 * @param order - The names, with the declarations that give them.
 * @param contributions - The declarations of the object.
 * @param standings - Where those that apply stand for their names, by position.
 * @returns A number for each name an applied declaration gives; its first place counts.
 */
export function orderAppliedNames(
  order: HandlerOrder,
  contributions: SelectionPlan['contributions'],
  standings: ReadonlyMap<number, Standing>,
): ReadonlyMap<string, number> {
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
