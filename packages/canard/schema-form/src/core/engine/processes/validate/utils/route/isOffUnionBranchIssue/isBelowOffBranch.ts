import type { SchemaFragment } from '../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../structures/record';
import { findFragmentHost } from './findFragmentHost';
import { isOffBranch } from './isOffBranch';

/**
 * Tell whether every way to a bound fragment leads through a branch that is off. A way that comes from the root of the form without
 * one settles it: the validator applies the fragment there, whatever the other ways are.
 * @param fragment - Bound copy whose enclosing branches are in question.
 * @param host - Live host of the copy.
 * @param fragments - The blueprint's fragment table, indexed by id.
 * @param isActive - Committed branch evidence at a live host.
 * @returns True when no way is left; false for a fragment nothing holds. Each fragment around it is asked about once.
 */
export const isBelowOffBranch = <Self extends FieldNodeRecord<Self>>(
  fragment: SchemaFragment,
  host: Self,
  fragments: readonly SchemaFragment[],
  isActive: (fragment: SchemaFragment, host: Self) => boolean,
): boolean => {
  const isOff = (ancestor: SchemaFragment): boolean => {
    const owner = findFragmentHost(ancestor, fragment, host);
    return owner !== null && isOffBranch(ancestor, owner, fragments, isActive);
  };
  const asked = [fragment];
  const reached = [fragment];
  for (const { ways } of reached) {
    if (!ways.length) return false;
    for (const { holderId } of ways) {
      const holder = fragments[holderId];
      if (asked.includes(holder)) continue;
      asked.push(holder);
      if (!isOff(holder)) reached.push(holder);
    }
  }
  return true;
};
