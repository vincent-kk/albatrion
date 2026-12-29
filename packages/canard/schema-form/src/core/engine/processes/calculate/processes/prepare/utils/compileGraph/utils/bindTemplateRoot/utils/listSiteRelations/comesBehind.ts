import { compareSettings } from '../../../../../../../../structures/graph/utils/relations/compareSettings';
import { listRelations } from '../../../../../../../../structures/graph/utils/relations/listRelations';
import { relateBelow } from '../../../../../../../../structures/graph/utils/relations/relateBelow';
import type { OrderQuestion, RootWay } from '../../../../../../types/templatePlace';

/**
 * Tell whether one way to the root of a template comes behind another one at every place of the enclosing template.
 * @param one - The way.
 * @param other - The other one.
 * @param above - How the root declarations of the enclosing template stand to each other.
 */
export const comesBehind = (
  { standing: one }: RootWay,
  { standing: other }: RootWay,
  above: readonly OrderQuestion[],
): boolean =>
  listRelations(above, one.root, other.root).every(({ relation }) => {
    const order =
      compareSettings(relateBelow(relation, one, other)) ||
      one.position - other.position;
    return order > 0;
  });
