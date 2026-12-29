import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { Relation } from '../../../../../../../structures/graph/types/relation';
import { listRelations } from '../../../../../../../structures/graph/utils/relations/listRelations';
import { relateBelow } from '../../../../../../../structures/graph/utils/relations/relateBelow';
import type {
  OrderQuestion,
  RootSite,
  RootWay,
} from '../../../../../types/templatePlace';
import { comesBehind } from './listSiteRelations/comesBehind';
import { excludesWay } from './listSiteRelations/excludesWay';
import { isPassed } from './listSiteRelations/isPassed';

/**
 * List how two root declarations of a template can stand to each other at a place where both apply: as each two of their ways
 * do that can be open together, unless another way is open whenever they are and is the one that counts. A declaration that
 * only refers to another one says nothing an order could change.
 * @param left - The first one.
 * @param right - The second one.
 * @param above - How the root declarations of the enclosing template stand to each other.
 * @returns Each relation once; none where the two never apply together.
 */
export function listSiteRelations(
  left: RootSite,
  right: RootSite,
  above: readonly OrderQuestion[],
): readonly Relation[] {
  if (left.ways[0].isBare || right.ways[0].isBare) return EMPTY_ARRAY;
  const found = new Map<string, Relation>();
  for (const one of listStands(left, above))
    for (const other of listStands(right, above)) {
      // Two that stand for one declaration never do so at the same way.
      if (one === other || excludesWay(one, other)) continue;
      const open = new Set([...one.conditionNames, ...other.conditionNames]);
      if (isPassed(left, one, open, above)) continue;
      if (isPassed(right, other, open, above)) continue;
      const { root } = one.standing;
      for (const { relation } of listRelations(above, root, other.standing.root)) {
        const here = relateBelow(relation, one.standing, other.standing);
        found.set(Object.values(here).join(), here);
      }
    }
  return [...found.values()];
}

/** List the ways at which a declaration can stand. One behind all others is never the first of two. */
const listStands = (
  { ways, standsFirst }: RootSite,
  above: readonly OrderQuestion[],
): readonly RootWay[] =>
  standsFirst
    ? ways.filter((way) =>
        ways.some((other) => other !== way && !comesBehind(way, other, above)),
      )
    : ways;
