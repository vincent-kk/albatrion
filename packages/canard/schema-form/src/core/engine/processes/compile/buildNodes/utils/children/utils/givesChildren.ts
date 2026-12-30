import {
  type GateWays,
  judgePlace,
  type PropertyDeclaration,
} from '../../../../../../structures/blueprint';

/**
 * Tell whether a declaration can let anything in it give children where a way leads to it: an open alternative never does when its
 * types leave out every container, and neither does such a piece that a condition chooses inside one.
 * @param gateWays - The joined conditions of the blueprint.
 * @param declaration - The declaration, after what it opens is recorded (`PropertyDeclaration.branch`).
 * @param isInside - Whether the way passes an open alternative before it comes to the declaration.
 */
export function givesChildren(
  gateWays: Map<string, GateWays>,
  { branch = [] }: Pick<PropertyDeclaration, 'branch'>,
  isInside: boolean,
): boolean {
  const place =
    branch.find(({ opens }) => opens)?.opens ??
    (isInside ? branch.find(({ chosen }) => chosen)?.chosen : undefined);
  return (
    !place ||
    judgePlace(gateWays, place, 'object') !== undefined ||
    judgePlace(gateWays, place, 'array') !== undefined
  );
}
