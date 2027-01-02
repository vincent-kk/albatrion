import { createSurroundingsReader } from '../../../../../../structures/state/utils/selections/createSurroundingsReader';
import { isPlacedStanding } from '../../../../../../structures/state/utils/selections/isPlacedStanding';
import type { CompileUnit, SurroundingsCell } from '../../../../types/compileUnit';
import { addAnswer } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/addAnswer';
import { readNeeds } from '../bindTemplateRoot/bindPlaceAnswers/bindAnswer/readNeeds';
import { bindPlaceOrder } from '../bindTemplateRoot/bindPlaceOrder';

/**
 * Get what tells where the declarations stand that a group at the root of a template extends. They are read once for the whole
 * group, so a group costs one reading of each and not one for every pair.
 * @param unit - The unit that uses the template; gains the occurrence at the first use.
 * @param field - The list or the recursive property that uses it.
 * @param roots - The declarations of the unit that the group extends, one list for all questions of the group.
 */
export function getSurroundingsCell(
  unit: CompileUnit,
  field: number,
  roots: readonly number[],
): SurroundingsCell {
  const known = unit.surroundingsCells.get(roots);
  if (known) return known;
  const order = bindPlaceOrder(unit, roots);
  const around = [...new Set(order.read.values())];
  const read = createSurroundingsReader(
    [...new Set(roots)],
    order,
    unit.compilation.inputs,
  );
  const needs = readNeeds(
    around.map((occurrence) => ({ occurrence, negated: false })),
  );
  const occurrence = addAnswer(unit, field, needs, (_, facts) =>
    read((asked) => {
      const held = facts[needs.consumedOccurrences.indexOf(asked)];
      return isPlacedStanding(held) ? held : undefined;
    }),
  );
  const { graph } = unit;
  (graph.standingCells ??= new Set()).add(occurrence);
  const cell = { occurrence, around, read };
  unit.surroundingsCells.set(roots, cell);
  return cell;
}
