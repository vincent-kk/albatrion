import type { PlaceOrder } from '../../../../../../structures/graph/types/graphAdmission';
import type { CompileUnit } from '../../../../types/compileUnit';
import { getAnswerGate } from './getAnswerGate';

/**
 * Bind what the place of a template decides about the order of some declarations in it.
 * @param unit - The template.
 * @param roots - The root declaration each of them comes from.
 * @returns The pairs both of whose sides are among them, or undefined when there is none.
 */
export function bindPlaceOrder(
  unit: CompileUnit,
  roots: readonly number[],
): PlaceOrder | undefined {
  const pairs = (unit.orderQuestions ?? [])
    .filter(({ left, right }) => roots.includes(left) && roots.includes(right))
    .map(({ left, right, question }) => ({
      left,
      right,
      gate: { occurrence: getAnswerGate(unit, question), negated: false },
    }));
  return pairs.length ? { pairs } : undefined;
}
