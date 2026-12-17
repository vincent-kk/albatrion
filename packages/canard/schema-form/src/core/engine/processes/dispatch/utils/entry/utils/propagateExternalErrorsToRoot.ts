import type { FieldNodeRecord } from '../../../../../structures/record';
import { rebuildRootExternalErrors } from './rebuildRootExternalErrors';

/**
 * Record one non-root node's external change for the root list; apply it now outside an entry.
 * Inside an entry (batch or write) the nodes accumulate and the root list is rebuilt once when
 * the outermost entry exits or before the next delivery wave.
 * @param node - Non-root occurrence whose external issues were just replaced or removed
 * @returns Nothing; the root event joins the caller's delivery
 */
export const propagateExternalErrorsToRoot = <
  Self extends FieldNodeRecord<Self>,
>(
  node: Self,
): void => {
  const root = node.rootNode;
  const runtime = root.runtime;
  (runtime.pendingExternalErrorNodes ??= new Set()).add(node);
  if (!runtime.entryDepth) rebuildRootExternalErrors(root);
};
