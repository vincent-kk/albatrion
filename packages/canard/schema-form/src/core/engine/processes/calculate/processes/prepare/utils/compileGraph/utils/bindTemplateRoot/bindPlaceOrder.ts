import type { PlaceOrder } from '../../../../../../structures/graph/types/relation';
import type { CompileUnit } from '../../../../types/compileUnit';
import { getAnswerGate } from './getAnswerGate';

/** The order in a graph without root declarations. */
const NO_ORDER: PlaceOrder = { groups: [], compiled: [], read: new Map() };

/**
 * Bind how the root declarations that some declarations in a template come from stand to each other. Where one stands is read
 * at the place only when another one of its group is among them and conditions can change the order of the two.
 * @param unit - The template.
 * @param roots - The root declaration each of them comes from.
 */
export function bindPlaceOrder(
  unit: CompileUnit,
  roots: readonly number[],
): PlaceOrder {
  const { rootOrder } = unit;
  if (!rootOrder) return NO_ORDER;
  const { groups, compiled, isFixed, questions } = rootOrder;
  const asked = [...new Set(roots)]
    .filter((root) => root >= 0)
    .sort((left, right) => left - right);
  const name = asked.join();
  const known = (unit.placeOrders ??= new Map());
  const order = known.get(name);
  if (order) return order;
  const read = new Map<number, number>();
  for (let start = 0, end = 0; start < asked.length; start = end) {
    while (end < asked.length && groups[asked[end]] === groups[asked[start]])
      end++;
    const members = asked.slice(start, end);
    if (members.length > 1 && members.some((root) => !isFixed[root]))
      for (const root of members)
        read.set(root, getAnswerGate(unit, questions.get(root)!));
  }
  const bound = { groups, compiled, read };
  known.set(name, bound);
  return bound;
}
