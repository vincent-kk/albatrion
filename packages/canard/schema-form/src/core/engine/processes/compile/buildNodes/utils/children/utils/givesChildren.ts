import {
  type GateWays,
  judgePlace,
  type PropertyDeclaration,
} from '../../../../../../structures/blueprint';

/**
 * Tell whether a declaration can let anything in it give children: an open alternative, or a piece that a condition chooses in one,
 * never does when its types leave out every container.
 * @param gateWays - The joined conditions of the blueprint.
 * @param declaration - The declaration, after what it opens is recorded (`PropertyDeclaration.branch`).
 */
export function givesChildren(
  gateWays: Map<string, GateWays>,
  { branch = [] }: Pick<PropertyDeclaration, 'branch'>,
): boolean {
  const place = branch
    .map(({ opens, chosen }) => opens ?? chosen)
    .find((each) => each);
  return (
    !place ||
    judgePlace(gateWays, place, 'object') !== undefined ||
    judgePlace(gateWays, place, 'array') !== undefined
  );
}
