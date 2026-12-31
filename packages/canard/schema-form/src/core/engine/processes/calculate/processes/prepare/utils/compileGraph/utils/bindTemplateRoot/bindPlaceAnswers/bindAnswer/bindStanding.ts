import type { PlaceAnswer } from '../../../../../../../../structures/graph/types/graphAdmission';
import { createStandingSelector } from '../../../../../../../../structures/state/utils/selections/createStandingSelector';
import { isRootSurroundings } from '../../../../../../../../structures/state/utils/selections/isRootSurroundings';
import type { CompileUnit } from '../../../../../../types/compileUnit';
import type { StandingQuestion } from '../../../../../../types/templatePlace';
import { getSurroundingsCell } from '../../../standings/getSurroundingsCell';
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
  const surroundings = getSurroundingsCell(unit, field, roots);
  const select = createStandingSelector(standing);
  const { graph } = unit;
  const occurrence = addAnswer(
    unit,
    field,
    readNeeds([{ occurrence: surroundings.occurrence, negated: false }]),
    // Before anything is decided the declarations stand as they were compiled.
    (_, [held]) =>
      select(isRootSurroundings(held) ? held : surroundings.read(isUnread)),
  );
  (graph.standingCells ??= new Set()).add(occurrence);
  return {
    occurrence,
    conditionLists: [],
    selectStanding: (read) => select(surroundings.read(read)),
    around: surroundings.around,
  };
}

/** Reads nothing: the order where the unit was compiled. */
const isUnread = (): undefined => undefined;
