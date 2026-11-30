import type { FieldNodeRecord } from '../../../../record';

/**
 * Index public records by current address while binding a settlement to a mounted tree.
 * @param root - Root of public records whose source state has just been adopted
 * @returns Live records alone; virtual nodes do not own their referenced children
 */
export function indexLiveRecords<Self extends FieldNodeRecord<Self>>(
  root: Self,
): ReadonlyMap<string, Self> {
  const records = new Map<string, Self>();
  const pending = [root];
  for (let node = pending.pop(); node; node = pending.pop()) {
    records.set(node.path, node);
    for (const child of node.children ?? [])
      if (child.__parent__ === node) pending.push(child);
  }
  return records;
}
