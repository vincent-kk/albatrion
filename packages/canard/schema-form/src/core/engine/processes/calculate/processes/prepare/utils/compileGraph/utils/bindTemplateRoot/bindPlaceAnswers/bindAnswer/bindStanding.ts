import type { PlaceAnswer } from '../../../../../../../../structures/graph/types/graphAdmission';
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
 * @param question - Where it stands in the unit, and what matters there for its order.
 */
export function bindStanding(
  unit: CompileUnit,
  field: number,
  { standing, roots }: StandingQuestion,
): PlaceAnswer {
  const order = bindPlaceOrder(unit, roots);
  const select = createStandingSelector(standing, order);
  // The others decide whether its order can change. Where it stands follows from the one it extends alone.
  const own = order.read.get(standing.root);
  const around = own === undefined ? [] : [own];
  const needs = readNeeds(
    around.map((occurrence) => ({ occurrence, negated: false })),
  );
  const { graph } = unit;
  const occurrence = addAnswer(unit, field, needs, (_, facts) =>
    select((read) => {
      const held = facts[needs.consumed.indexOf(read)];
      return isPlacedStanding(held) ? held : undefined;
    }),
  );
  (graph.standingCells ??= new Set()).add(occurrence);
  return { occurrence, conditionLists: [], standing: select, around };
}
