import { compareNumberLists } from '../../../../../../../../../foundations/utils/compute/compareNumberLists';
import type { HandlerOrder } from '../../../../../../../structures/contract/types/handlerOrder';
import type { SelectionPlan } from '../../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../../structures/state/types/state';
import { placeStanding } from '../../../../../../../structures/state/utils/selections/placeStanding';
import { readSelection } from '../../../../../../../structures/state/utils/selections/readSelection';
import { readStandingAt } from '../../../../../../../structures/state/utils/selections/readStandingAt';

/**
 * Number the child names of an object where its declarations stand to each other as its place says: by the order they are
 * written, then by the position of the name in its own `properties`, then the target of a `$ref` before its place.
 * @param state - The state at the start of the wave.
 * @param object - The object.
 * @param order - The names, with the declarations that give them.
 * @param plan - The declarations of the object, and where each one stands.
 * @returns A number for each name an applied declaration gives; its first place counts.
 */
export function orderAppliedNames(
  state: State,
  object: number,
  order: HandlerOrder,
  { contributions, placeOrder }: SelectionPlan,
): ReadonlyMap<string, number> {
  const { standings, order: rootOrder } = placeOrder!;
  const applied = readSelection(state, object)?.selections ?? [];
  const read = (occurrence: number) =>
    readStandingAt(state, state.instanceMap[object], occurrence);
  const names = [...order].flatMap(([name, places]) =>
    places
      .filter(({ owner }) => applied.includes(owner))
      .map(({ owner, index }) => {
        const at = contributions.findIndex(({ input }) => input === owner);
        const { rank, depths } = placeStanding(standings[at], rootOrder, read);
        return { name, index, rank, depths };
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
