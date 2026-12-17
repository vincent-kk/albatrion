import { updateFieldNodeNameAndPath } from '../../../../../../structures/record';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Move each record that left in this operation under its surviving parent's current path.
 * Runs after the surviving records took their new paths, so a field that left inside an item
 * an array edit moved follows the item, as its kept source does.
 * @param retired - Records that left in this operation, parents before their children
 * @returns Nothing; a record whose parent also left, such as one inside a removed item, keeps its path
 */
export function relocateRetiredRecords<Self extends FieldNodeRecord<Self>>(
  retired: Iterable<Self>,
): void {
  for (const node of retired) {
    const parent = node.__parent__;
    if (parent && !parent.isDetached)
      updateFieldNodeNameAndPath(node, node.name, parent);
  }
}
