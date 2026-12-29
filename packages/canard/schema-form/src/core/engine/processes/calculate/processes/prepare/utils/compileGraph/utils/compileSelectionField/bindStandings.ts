import type {
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindPlaceOrder } from '../bindTemplateRoot/bindPlaceOrder';
import { listStandings } from '../listStandings';

/**
 * Bind where the contributions of an address stand in a template.
 * @param unit - The template, or the graph of the form.
 * @param parent - The field that holds the address.
 * @param contributions - The contributions, in the order they have where the template was compiled.
 * @returns Undefined where that order holds at every place, and the references beside which settings stand tell theirs: in the
 *   graph of the form, and for contributions of one root declaration.
 */
export function bindStandings(
  unit: CompileUnit,
  parent: number,
  contributions: readonly SelectionContribution[],
): SelectionPlan['placeOrder'] {
  if (!unit.rootStandings || contributions.length < 2) return undefined;
  const standings = listStandings(unit, parent, contributions);
  const roots = [...new Set(standings.map(({ root }) => root))];
  if (roots.length < 2) return undefined;
  const { groups } = unit.rootOrder!;
  const isGrouped = roots.some(
    (root, at) =>
      root >= 0 &&
      roots.some((other, index) => index < at && other >= 0 && groups[other] === groups[root]),
  );
  // The references beside which settings stand tell the order of the place the template was compiled for.
  const isReferred = contributions.some(({ input }) => input.referencePriority);
  return isGrouped || isReferred
    ? { standings, order: bindPlaceOrder(unit, roots) }
    : undefined;
}
