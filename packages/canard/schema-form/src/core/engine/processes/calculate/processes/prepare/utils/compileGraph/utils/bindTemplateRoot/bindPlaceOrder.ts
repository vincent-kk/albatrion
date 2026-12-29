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
  const { orderQuestions } = unit;
  if (!orderQuestions?.length) return NO_ORDER;
  const asked = new Set(roots);
  const name = [...asked].sort((left, right) => left - right).join();
  const known = (unit.placeOrders ??= new Map());
  const order = known.get(name) ?? {
    pairs: orderQuestions
      .filter(({ left, right }) => asked.has(left) && asked.has(right))
      .map(({ left, right, relations }) => ({
        left,
        right,
        relations: relations.map(({ relation, question }) => ({
          relation,
          ...(question !== undefined && {
            gate: { occurrence: getAnswerGate(unit, question), negated: false },
          }),
        })),
      })),
  };
  known.set(name, order);
  return order;
}

const NO_ORDER: PlaceOrder = { pairs: [] };
