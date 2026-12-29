import type { PlaceAnswer } from '../../../../../../../../structures/graph/types/graphAdmission';
import type { GateCoordinate } from '../../../../../../../../structures/graph/types/selection';
import { createStandingSelector } from '../../../../../../../../structures/state/utils/selections/createStandingSelector';
import { isPlacedStanding } from '../../../../../../../../structures/state/utils/selections/isPlacedStanding';
import type { CompileUnit } from '../../../../../../types/compileUnit';
import type { StandingQuestion } from '../../../../../../types/templatePlace';
import { bindPlaceOrder } from '../../bindPlaceOrder';
import { addAnswer } from './addAnswer';
import { readNeeds } from './readNeeds';

/**
 * Bind an occurrence that holds where a declaration stands at a place.
 * @param unit - The unit that answers.
 * @param field - The list or the recursive property that uses the template.
 * @param conditionLists - The bound conditions of each way of the declaration.
 * @param question - Its ways, and the root declarations of the unit that matter for its order.
 */
export function bindStanding(
  unit: CompileUnit,
  field: number,
  conditionLists: readonly (readonly GateCoordinate[])[],
  { ways, roots }: StandingQuestion,
): PlaceAnswer {
  const order = bindPlaceOrder(unit, roots);
  const standing = createStandingSelector({
    ways,
    order,
    hasSeveralRoots: roots.length > 1,
  });
  const around = [...order.read.values()];
  const needs = readNeeds([
    ...conditionLists.flat(),
    ...around.map((occurrence) => ({ occurrence, negated: false })),
  ]);
  const { graph } = unit;
  const occurrence = addAnswer(unit, field, needs, (holds, facts) =>
    standing(
      (way) => conditionLists[way].every(holds),
      (read) => {
        const held = facts[needs.consumed.indexOf(read)];
        return isPlacedStanding(held) ? held : undefined;
      },
    ),
  );
  (graph.standings ??= new Set()).add(occurrence);
  return { occurrence, conditionLists, standing };
}
