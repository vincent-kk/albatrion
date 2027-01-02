import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { orderByWay } from '../../declarations/orderByWay';
import { givesChildren } from '../utils/givesChildren';
import { isOpenAlternative } from '../utils/isOpenAlternative';

/**
 * Put the declarations of a node in the order in which they give its children: by their first way that can give any. A way through
 * an open alternative that takes no container tells nothing about the children, but can be the first one of its definition.
 * @param context - The fragments with their ways, and the joined conditions.
 * @param holders - The declarations by their fragments.
 * @param declarations - The declarations, by their first way.
 * @returns The same list where every one of them can give children.
 */
export function orderGivers(
  { fragments, gateWays }: Pick<AnalysisContext, 'fragments' | 'gateWays'>,
  holders: ReadonlyMap<number, PropertyDeclaration>,
  declarations: readonly PropertyDeclaration[],
): readonly PropertyDeclaration[] {
  if (declarations.every((each) => givesChildren(gateWays, each, true)))
    return declarations;
  return orderByWay(fragments, declarations, (id, { holderId }, isInside) => {
    const declaration = holders.get(id);
    // What holds the field lies at another address, where its own alternatives count.
    if (!declaration) return false;
    const isAround = isInside && holders.has(holderId);
    if (!givesChildren(gateWays, declaration, isAround)) return undefined;
    return isAround || isOpenAlternative(declaration);
  });
}
