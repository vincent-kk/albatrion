import type { PlaceOrder } from '../../../../../../structures/graph/types/relation';
import type { CompileUnit } from '../../../../types/compileUnit';
import { getStandingCell } from '../standings/getStandingCell';
import { getAnswerGate } from './getAnswerGate';

/**
 * Bind how the declarations of a unit stand to each other that some others extend. Where one stands is read only when conditions
 * can change it: for one at the root of a template, where another one of its group is among them or below them.
 * @param unit - The unit.
 * @param roots - The declaration each of them extends.
 */
export function bindPlaceOrder(
  unit: CompileUnit,
  roots: readonly number[],
): PlaceOrder {
  const { order, headCount, standingQuestions } = unit;
  const asked = [...new Set(roots)]
    .filter((root) => root >= 0)
    .sort((left, right) => left - right);
  const name = asked.join();
  const known = (unit.placeOrders ??= new Map());
  const held = known.get(name);
  if (held) return held;
  const read = new Map<number, number>();
  const counted = new Set<number>();
  for (const root of asked) {
    if (root >= headCount) {
      if (!order.isFixed[root]) read.set(root, getStandingCell(unit, root));
      continue;
    }
    const question = standingQuestions.get(root);
    // Beside a declaration below the root nothing tells which of the root it extends.
    const isCompared = asked.some(
      (other) =>
        other !== root &&
        (other >= headCount || order.groups[other] === order.groups[root]),
    );
    if (question === undefined || !(isCompared || order.isCounted[root])) continue;
    read.set(root, getAnswerGate(unit, question));
    const group = order.groups[root];
    if (order.groups.every((each, at) => each !== group || order.isFixed[at]))
      counted.add(root);
  }
  const bound = { groups: order.groups, compiled: order.compiled, read, counted };
  known.set(name, bound);
  return bound;
}
