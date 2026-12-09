import { requireRuntimeFieldNode } from '../../runtime/requireRuntimeFieldNode';
import type { FieldNode } from '../../type';

/**
 * Read the detachment flag for an input binding's late callback.
 * @param node - Public occurrence supplied by the mounted schema-form binding
 * @returns Whether the occurrence has left the published shape
 * @throws TypeError when the node does not belong to the binding runtime
 */
export const isFieldNodeDetached = (node: FieldNode): boolean =>
  requireRuntimeFieldNode(node).isDetached;
