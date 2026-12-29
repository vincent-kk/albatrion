import { compareSettings } from '../../../../../../../../structures/graph/utils/relations/compareSettings';
import { listRelations } from '../../../../../../../../structures/graph/utils/relations/listRelations';
import { relateBelow } from '../../../../../../../../structures/graph/utils/relations/relateBelow';
import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../../types/templatePlace';

/**
 * Tell whether a declaration never stands at a way while some conditions hold, because another way of it is open then too and
 * counts instead: a later one, or an earlier one where the declaration stands at its first way.
 * @param site - The declaration.
 * @param at - The way.
 * @param open - The names of the conditions that hold.
 * @param above - How the root declarations of the enclosing template stand to each other.
 */
export const isPassed = (
  { ways, standsFirst }: RootSite,
  { standing }: RootWay,
  open: ReadonlySet<string>,
  above: readonly OrderQuestion[],
): boolean =>
  ways.some(({ standing: other, conditionNames }) => {
    if (other === standing) return false;
    if (!conditionNames.every((name) => open.has(name))) return false;
    return listRelations(above, other.root, standing.root).every(
      ({ relation }) => {
        const order =
          compareSettings(relateBelow(relation, other, standing)) ||
          other.position - standing.position;
        return standsFirst ? order < 0 : order > 0;
      },
    );
  });
