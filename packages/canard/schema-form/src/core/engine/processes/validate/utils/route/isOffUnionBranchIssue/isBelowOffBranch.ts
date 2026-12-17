import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { findFragmentHost } from './findFragmentHost';
import { isOffBranch } from './isOffBranch';
import type { RouteIndex } from './routeIndex';

/**
 * Look for an off branch along the unique parent chain of a bound fragment.
 * @param fragment - Bound copy whose enclosing branch is in question.
 * @param host - Live host of the copy.
 * @param parents - Fragment parents by identity.
 * @param fragments - The blueprint's fragment table, indexed by id.
 * @param isActive - Committed branch evidence at a live host.
 * @returns True when a unique ancestor proves the fragment belongs to an off branch.
 */
export const isBelowOffBranch = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  host: Self,
  parents: RouteIndex['parents'],
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  let enclosing = parents.get(fragment.id);
  while (enclosing?.length === 1) {
    const ancestor = fragments[enclosing[0]];
    const owner = findFragmentHost(ancestor, fragment, host);
    if (owner && isOffBranch(ancestor, owner, fragments, isActive)) return true;
    enclosing = parents.get(ancestor.id);
  }
  return false;
};
