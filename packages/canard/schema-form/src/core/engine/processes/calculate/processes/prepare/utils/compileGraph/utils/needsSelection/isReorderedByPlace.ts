import { orderReferenceSettings } from '../../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { OrderPair } from '../../../../../../structures/graph/types/graphAdmission';
import { compareWays } from '../../../../../../structures/state/utils/selections/compareWays';
import { readRelation } from '../../../../../../structures/state/utils/selections/readRelation';
import type { CompileUnit } from '../../../../types/compileUnit';
import { listStandings } from '../listStandings';

/**
 * Tell whether the declarations of a field stand to each other at the place of its template otherwise than in their list and
 * by the references they carry, which tell the place the template was first compiled for. Only a selection carries the order
 * of the place, so such a field needs one even where nothing chooses among its declarations. Binds nothing: the fields of the
 * template are still being laid out.
 * @param unit - The template, or the graph of the form.
 * @param parent - The field that holds this one, or -1 for the root of the template.
 * @param edge - What brings the declarations.
 */
export function isReorderedByPlace(
  unit: CompileUnit,
  parent: number,
  edge: EdgeInput,
): boolean {
  const { contributions } = edge;
  if (!unit.rootStandings || contributions.length < 2) return false;
  const standings = listStandings(
    unit,
    parent,
    contributions.map((input) => ({ edge, input })),
  );
  const roots = standings.map(({ root }) => root);
  if (roots.every((root) => root === roots[0])) return false;
  const pairs = (unit.orderQuestions ?? []).filter(
    ({ left, right }) => roots.includes(left) && roots.includes(right),
  );
  if (pairs.some(({ relations }) => relations.length > 1)) return true;
  const fixed = pairs.map(
    ({ left, right, relations }): OrderPair => ({
      left,
      right,
      relations: relations.map(({ relation }) => ({ relation })),
    }),
  );
  const listed = orderReferenceSettings(
    standings,
    ({ position }) => contributions[position].referencePriority,
  );
  return (
    standings.some(
      (standing, index) =>
        index > 0 &&
        readRelation(standings[index - 1], standing, fixed, isUndecided)
          .authoredOrder > 0,
    ) ||
    listed.some(
      (standing, index) =>
        index > 0 &&
        compareWays(listed[index - 1], standing, fixed, isUndecided) > 0,
    )
  );
}

/** Never asked: every two declarations stand to each other in one way here. */
const isUndecided = (): boolean => false;
