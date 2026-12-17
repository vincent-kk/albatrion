import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';

import type { FieldNodeRecord } from '../../../../../../structures/record';
import { readMountedLoadOriginal } from './readMountedLoadOriginal';
import { readVirtualDefaultValue } from './readVirtualDefaultValue';

/**
 * Read a node's original load source without observing later caller writes.
 * @param node - Node reference retaining its absolute path
 * @returns The source at that storage path, or the constituent source tuple for a virtual group,
 * which keeps its reference while every constituent source is unchanged
 */
export const readFieldNodeDefaultValue = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): unknown => {
  if (node.isDetached) return node.__detachedReads__?.defaultValue;
  if (node.behavior.type === NODE_TYPE_VIRTUAL) return readVirtualDefaultValue(node);
  return readMountedLoadOriginal(node);
};
