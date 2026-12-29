import { compareNumberLists } from '../../../../../../../../foundations/utils/compute/compareNumberLists';
import { orderReferenceSettings } from '../../../../../../../../foundations/utils/selection/orderReferenceSettings';
import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import type { RootStanding } from '../../../../../../structures/graph/types/relation';
import { compareWays } from '../../../../../../structures/state/utils/selections/compareWays';
import { placeStanding } from '../../../../../../structures/state/utils/selections/placeStanding';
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
  const roots = [...new Set(standings.map(({ root }) => root))];
  if (roots.length < 2) return false;
  const { rootOrder } = unit;
  const { groups, isFixed } = rootOrder!;
  if (
    roots.some(
      (root) =>
        root >= 0 &&
        !isFixed[root] &&
        roots.some((other) => other !== root && groups[other] === groups[root]),
    )
  )
    return true;
  const fixed = { ...rootOrder!, read: new Map<number, number>() };
  const place = (standing: RootStanding) =>
    placeStanding(standing, fixed, isUnread);
  const listed = orderReferenceSettings(
    standings,
    ({ position }) => contributions[position].referencePriority,
  );
  return (
    standings.some(
      (standing, index) =>
        index > 0 &&
        compareNumberLists(
          place(standings[index - 1]).rank,
          place(standing).rank,
        ) > 0,
    ) ||
    listed.some(
      (standing, index) =>
        index > 0 && compareWays(listed[index - 1], standing, fixed, isUnread) > 0,
    )
  );
}

/** Never asked: every two declarations stand to each other in one way here. */
const isUnread = (): undefined => undefined;
