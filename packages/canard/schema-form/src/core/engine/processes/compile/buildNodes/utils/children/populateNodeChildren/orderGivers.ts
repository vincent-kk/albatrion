import type { PropertyDeclaration } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { orderByWay } from '../../declarations/orderByWay';
import { givesChildren } from '../utils/givesChildren';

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
  const gives = (declaration: PropertyDeclaration): boolean =>
    !declaration.branch || givesChildren(gateWays, declaration);
  if (declarations.every(gives)) return declarations;
  return orderByWay(fragments, declarations, ({ holderId }) => {
    const holder = holders.get(holderId);
    return !holder || gives(holder);
  });
}
