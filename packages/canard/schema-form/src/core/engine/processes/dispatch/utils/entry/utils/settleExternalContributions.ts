import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { isTreeRecord } from '../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../structures/record';

/**
 * Bring what each node contributed to the root's external list up to date, at the moment the root is given a whole list. What a node gave
 * up before, or held when it left, belongs to the list that ends here, so it takes nothing out of the new one. A node that is there
 * still gives up what it holds when it lets go of it or leaves.
 * @param root - The root that is given a list. Its runtime loses the changes that waited for a rebuild and the entries of nodes that left.
 */
export const settleExternalContributions = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): void => {
  const { runtime } = root;
  const { nodeErrors, unboundExternalErrors } = runtime;
  for (const node of nodeErrors?.keys() ?? EMPTY_ARRAY)
    if (isTreeRecord<Self>(node, runtime) && node.isDetached)
      nodeErrors?.delete(node);
  for (const node of unboundExternalErrors?.keys() ?? EMPTY_ARRAY)
    if (node.isDetached) unboundExternalErrors?.delete(node);
  runtime.pendingExternalErrorNodes = undefined;
  runtime.externalContributions = nodeErrors && new Map(nodeErrors);
  runtime.externalContributions?.delete(root);
};
