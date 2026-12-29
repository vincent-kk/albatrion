import type { HandlerOrder } from '../../../../../../../structures/contract/types/handlerOrder';
import type {
  GateCoordinate,
  SelectionPlan,
} from '../../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../../structures/state/types/state';
import { matchesGate } from '../../../../../../../structures/state/utils/selections/matchesGate';
import { readRelation } from '../../../../../../../structures/state/utils/selections/readRelation';
import { readSelection } from '../../../../../../../structures/state/utils/selections/readSelection';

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
  const { standings, pairs } = placeOrder!;
  const applied = readSelection(state, object)?.selections ?? [];
  const holds = (gate: GateCoordinate) =>
    matchesGate(state, state.instanceMap[object], gate);
  const names = [...order].flatMap(([name, places]) =>
    places
      .filter(({ owner }) => applied.includes(owner))
      .map(({ owner, index }) => {
        const at = contributions.findIndex(({ input }) => input === owner);
        return { name, index, standing: standings[at] };
      }),
  );
  names.sort((left, right) => {
    const { authoredOrder, referenceOrder } = readRelation(
      left.standing,
      right.standing,
      pairs,
      holds,
    );
    return authoredOrder || left.index - right.index || referenceOrder;
  });
  const numbers = new Map<string, number>();
  for (const { name } of names)
    if (!numbers.has(name)) numbers.set(name, numbers.size);
  return numbers;
}
