import { FieldNodeEventType } from '../../../../structures/record';
import type { FieldNodeRecord } from '../../../../structures/record';
import { readFieldNodeRevision } from '../../../dispatch';

/**
 * Observe requests delivered to the records in a flat form.
 * @param root - Mounted root with only leaf children
 * @returns A reader of paths whose refresh revision advances after this snapshot
 */
export function observeRefreshPaths<Self extends FieldNodeRecord<Self>>(
  root: Self,
): () => string[] {
  const bit = FieldNodeEventType.RequestRefresh;
  const before = [root, ...(root.children ?? [])].map((node) => ({
    node,
    revision: readFieldNodeRevision(node, bit),
  }));
  return () =>
    before.flatMap(({ node, revision }) =>
      readFieldNodeRevision(node, bit) > revision ? [node.path] : [],
    );
}
