import { orderReferenceSettings } from '../../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { compareWays } from '../../../../../../structures/state/utils/selections/compareWays';
import { readRelation } from '../../../../../../structures/state/utils/selections/readRelation';
import type { CompileUnit } from '../../../../types/compileUnit';
import { bindStandings } from '../compileSelectionField/bindStandings';

/**
 * Tell whether the declarations of a field stand to each other at the place of its template otherwise than in their list and
 * by the references they carry, which tell the place the template was first compiled for. Only a selection carries the order
 * of the place, so such a field needs one even where nothing chooses among its declarations.
 * @param unit - The template, or the graph of the form.
 * @param parent - The field that holds this one, or -1 for the root of the template.
 * @param edge - What brings the declarations.
 */
export function isReorderedByPlace(
  unit: CompileUnit,
  parent: number,
  edge: EdgeInput,
): boolean {
  const placeOrder = bindStandings(
    unit,
    parent,
    edge.contributions.map((input) => ({ edge, input })),
  );
  if (!placeOrder) return false;
  const { pairs, standings } = placeOrder;
  if (pairs.some(({ relations }) => relations.length > 1)) return true;
  const listed = orderReferenceSettings(
    standings,
    ({ position }) => edge.contributions[position].referencePriority,
  );
  return (
    standings.some(
      (standing, index) =>
        index > 0 &&
        readRelation(standings[index - 1], standing, pairs, isUndecided)
          .authoredOrder > 0,
    ) ||
    listed.some(
      (standing, index) =>
        index > 0 &&
        compareWays(listed[index - 1], standing, pairs, isUndecided) > 0,
    )
  );
}

/** Never asked: every two declarations stand to each other in one way here. */
const isUndecided = (): boolean => false;
