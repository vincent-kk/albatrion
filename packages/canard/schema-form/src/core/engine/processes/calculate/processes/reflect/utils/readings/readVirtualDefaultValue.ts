import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { keepEqualResult } from '../../../../../../foundations/utils/trace/keepEqualResult';
import { verifyTrace } from '../../../../../../foundations/utils/trace/verifyTrace';
import { readLoadProperty } from './readLoadProperty';
import { readMountedLoadOriginal } from './readMountedLoadOriginal';

/**
 * Project a virtual group's constituent load sources, keeping the previous tuple while it still matches. A group that
 * leaves after its parent reads what the parent kept, since another field may have the parent's address by then.
 * @param node - Virtual group that has not detached yet; the caller answers detached reads from their capture
 * @returns The memoized tuple, as its consumer may have edited it, when a fresh declaration-ordered
 * projection of the current load snapshot passes `verifyTrace` against it, so an unchanged read
 * returns the same reference; otherwise the fresh unfrozen tuple, which replaces it in the node's
 * `__virtualDefaultValue__`. Empty when the group has no parent.
 */
export const readVirtualDefaultValue = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): readonly unknown[] => {
  const parent = node.__parent__;
  if (!parent) return EMPTY_ARRAY;
  const host = parent.isDetached
    ? parent.__detachedReads__?.defaultValue
    : readMountedLoadOriginal(parent);
  const fields = node.blueprintNode.fields ?? EMPTY_ARRAY;
  const projection: unknown[] = [];
  for (let index = 0; index < fields.length; index++)
    projection.push(readLoadProperty(host, fields[index]));
  const previous = node.__virtualDefaultValue__;
  const value = keepEqualResult(previous, projection, verifyTrace);
  if (value !== previous) node.__virtualDefaultValue__ = value;
  return value;
};
