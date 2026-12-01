import type { FieldNodeRecord } from '../../../record';
import { refuseDetachedWrite } from './refuseDetachedWrite';

/**
 * Resolve a held write to the currently published record of its instance.
 * @param node - Held record, possibly detached during a failed solve's diagnostic publication
 * @returns A live record of the same instance, or absence when the write was refused
 */
export const resolveHeldWriteNode = <Self extends FieldNodeRecord<Self>>(
  node: Self,
): Self | undefined => {
  if (!node.isDetached) return node;
  const current = node.rootNode.runtime.resolveSettlementWriteNode?.(node);
  if (current) return current;
  refuseDetachedWrite(node);
  return undefined;
};
