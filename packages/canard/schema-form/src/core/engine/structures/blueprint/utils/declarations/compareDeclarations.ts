import { compareNumberLists } from '../../../../foundations/utils/compute/compareNumberLists';
import type { PropertyDeclaration } from '../../types/node';

/**
 * Compare two declarations by the model's rank: their rank paths lexicographically, a prefix first. The order is
 * independent of object key insertion. The target of a `$ref` and its place have one rank, so a sort keeps the order they
 * were given in, and a caller that needs another one compares further.
 * @param left - A declaration of one blueprint.
 * @param right - Another declaration of the same blueprint.
 * @returns Negative when `left` ranks first, positive when `right` does, 0 at one rank.
 */
export function compareDeclarations(
  left: PropertyDeclaration,
  right: PropertyDeclaration,
): number {
  return compareNumberLists(left.order, right.order);
}
