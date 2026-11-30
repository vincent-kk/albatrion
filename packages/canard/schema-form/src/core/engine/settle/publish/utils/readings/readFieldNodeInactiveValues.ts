import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord } from '../../../../record';
import { resolveStorageTargets } from '../../../../utils/paths/resolveStorageTargets';

/**
 * Read the inactive projection installed by publication.
 * @param node - Public occurrence or a retained detached reference.
 * @returns Kept source readings in the same order as the owning record.
 */
export function readFieldNodeInactiveValues<Self extends FieldNodeRecord<Self>>(
  node: Self,
): readonly { path: string; value: unknown }[] {
  if (node.isDetached) return node.__detachedReads__?.inactiveValues ?? node.__inactiveValues__ ?? EMPTY_ARRAY;
  if (node.behavior.type !== 'virtual' || !node.__parent__)
    return node.__inactiveValues__ ?? EMPTY_ARRAY;
  const targets = resolveStorageTargets(node) ?? EMPTY_ARRAY;
  return node.__parent__.__inactiveValues__?.filter(({ path }) =>
    targets.some((target) => path === target.path || isDescendantPath(path, target.path)),
  ) ?? EMPTY_ARRAY;
}
