import type { PlaceOrder } from '../../../../../../structures/graph/types/graphAdmission';
import type { CompileUnit } from '../../../../types/compileUnit';
import { getAnswerGate } from './getAnswerGate';

/**
 * Bind how the root declarations that some declarations in a template come from stand to each other.
 * @param unit - The template.
 * @param roots - The root declaration each of them comes from.
 * @returns The pairs both of whose sides are among them; none for two that stand in their order.
 */
export function bindPlaceOrder(
  unit: CompileUnit,
  roots: readonly number[],
): PlaceOrder {
  const pairs = (unit.orderQuestions ?? [])
    .filter(({ left, right }) => roots.includes(left) && roots.includes(right))
    .map(({ left, right, relations }) => ({
      left,
      right,
      relations: relations.map(({ relation, question }) => ({
        relation,
        ...(question !== undefined && {
          gate: { occurrence: getAnswerGate(unit, question), negated: false },
        }),
      })),
    }));
  return { pairs };
}
