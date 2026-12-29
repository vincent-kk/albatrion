import type { GateCoordinate } from '../../../../../../../../structures/graph/types/selection';
import type { OrderNeeds } from '../../../../../../types/answerNeeds';
import type { CompileUnit } from '../../../../../../types/compileUnit';
import type { PlaceQuestion } from '../../../../../../types/templatePlace';
import { bindPlaceOrder } from '../../bindPlaceOrder';
import { listOrderGates } from '../../listOrderGates';
import { readNeeds } from './readNeeds';

/**
 * Bind what a question about the order of two declarations needs.
 * @param unit - The unit that answers.
 * @param conditionLists - The bound conditions of each way of the two.
 * @param order - The question.
 */
export function bindOrderNeeds(
  unit: CompileUnit,
  conditionLists: readonly (readonly GateCoordinate[])[],
  { ways }: NonNullable<PlaceQuestion['order']>,
): OrderNeeds {
  const { pairs } = bindPlaceOrder(
    unit,
    ways.map(({ standing }) => standing.root),
  );
  const needed = [...conditionLists.flat(), ...listOrderGates(pairs)];
  return { pairs, needs: readNeeds(needed) };
}
