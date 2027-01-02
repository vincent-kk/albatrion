import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Read the inactive projection installed by publication.
 * @param node - Public occurrence or a retained detached reference
 * @returns The frozen list publication installed, the one kept at departure for a detached
 * reference, or the shared empty list
 */
export function readFieldNodeInactiveValues<Self extends FieldNodeRecord<Self>>(
  node: Self,
): readonly { path: string; value: unknown }[] {
  if (node.isDetached)
    return node.__detachedReads__?.inactiveValues ?? node.__inactiveValues__ ?? EMPTY_ARRAY;
  return node.__inactiveValues__ ?? EMPTY_ARRAY;
}
