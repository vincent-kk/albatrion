import type {
  SelectionContribution,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindPlaceOrder } from '../bindTemplateRoot/bindPlaceOrder';
import { findStanding } from '../findStanding';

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
  contributions: readonly Pick<SelectionContribution, 'edge' | 'input'>[],
): SelectionPlan['placeOrder'] {
  const isReferred = contributions.some(({ input }) => input.referencePriority);
  if (!unit.rootStandings || contributions.length < 2) return undefined;
  if (!isReferred && !unit.orderQuestions?.length) return undefined;
  const standings = contributions.map(({ edge, input }, position) => {
    const referred =
      parent < 0 && input.isBareReference
        ? unit.referredRoots?.get(input.schemaPath)
        : undefined;
    return {
      ...(referred === undefined
        ? findStanding(unit, { parent, edge }, input)
        : { root: referred, rank: [], depths: [] }),
      position,
    };
  });
  const roots = standings.map(({ root }) => root);
  const { pairs } = bindPlaceOrder(unit, roots);
  const isMixed = isReferred && roots.some((root) => root !== roots[0]);
  return pairs.length || isMixed ? { pairs, standings } : undefined;
}
