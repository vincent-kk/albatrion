import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { findFragmentHost } from './findFragmentHost';
import { isOffBranch } from './isOffBranch';

/**
 * Look for an off branch among the fragments a bound fragment is nested in.
 * @param fragment - Bound copy whose enclosing branch is in question.
 * @param host - Live host of the copy.
 * @param fragments - The blueprint's fragment table, indexed by id.
 * @param isActive - Committed branch evidence at a live host.
 * @returns True when an ancestor proves the fragment belongs to an off branch.
 */
export const isBelowOffBranch = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  host: Self,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  let enclosing = fragment.parentId;
  while (enclosing !== undefined) {
    const ancestor = fragments[enclosing];
    const owner = findFragmentHost(ancestor, fragment, host);
    if (owner && isOffBranch(ancestor, owner, fragments, isActive)) return true;
    enclosing = ancestor.parentId;
  }
  return false;
};
