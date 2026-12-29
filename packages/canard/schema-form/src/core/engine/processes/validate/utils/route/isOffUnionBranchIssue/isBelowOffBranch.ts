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
 * @returns True when every way to the fragment lies below an off branch.
 */
export const isBelowOffBranch = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  host: Self,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const known = new Map<number, boolean>();
  const isBelow = (id: number, ways: SchemaFragment['ways']): boolean => {
    const met = known.get(id);
    if (met !== undefined) return met;
    const isOff =
      ways.length > 0 &&
      ways.every(({ holderId }) => {
        const ancestor = fragments[holderId];
        const owner = findFragmentHost(ancestor, fragment, host);
        return (
          (owner !== null &&
            isOffBranch(ancestor, owner, fragments, isActive)) ||
          isBelow(holderId, ancestor.ways)
        );
      });
    known.set(id, isOff);
    return isOff;
  };
  return isBelow(fragment.id, fragment.ways);
};
