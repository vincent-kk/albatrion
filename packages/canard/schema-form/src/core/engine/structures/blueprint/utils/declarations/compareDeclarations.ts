import { compareNumberLists } from '../../../../foundations/utils/compute/compareNumberLists';
import type { PropertyDeclaration } from '../../types/node';

/**
 * Compare two declarations in the model's total order: their rank paths lexicographically, a prefix first, then their
 * identities. The order is independent of object key insertion.
 * @param left - A declaration of one blueprint.
 * @param right - Another declaration of the same blueprint.
 * @returns Negative when `left` is authored first, positive when `right` is, 0 for one identity at one rank.
 */
export function compareDeclarations(
  left: PropertyDeclaration,
  right: PropertyDeclaration,
): number {
  return compareNumberLists(left.order, right.order) || left.id - right.id;
}
