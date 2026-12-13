import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode } from '../../../../../../blueprint';
import type { ModelValue } from '../../../../../types/modelData';
import { groupNamedStorageEntries } from '../../../../../utils/sources/groupNamedStorageEntries';
import type { StoredChildReader } from './storedPortion';

/**
 * Assemble present object members in raw-key and declared child order.
 * @param value - Stored object extras or complete opaque object.
 * @param layouts - Authored layouts addressing named children.
 * @param isSplit - Whether declared children have independent slots.
 * @param readChild - Reader for each embedded or separately stored portion.
 * @returns Stored object with excluded or absent keys omitted.
 */
export function readStoredObject(
  value: Readonly<Record<string, ModelValue>>,
  layouts: readonly BlueprintNode[],
  isSplit: boolean,
  readChild: StoredChildReader,
): ModelValue {
  for (const layout of layouts) layout.materializeChildren?.();
  const named = groupNamedStorageEntries(layouts);
  const entries = new Map<string, ModelValue>();
  for (const [name, raw] of Object.entries(value)) {
    const child = readChild(
      name,
      raw,
      named.get(name)?.map(({ node }) => node) ?? [],
    );
    if (child !== undefined) entries.set(name, child);
  }
  if (isSplit)
    for (const [name, routes] of named) {
      if (hasOwnProperty(value, name) || routes[0].node.kind === 'virtual')
        continue;
      const child = readChild(
        name,
        undefined,
        routes.map(({ node }) => node),
      );
      if (child !== undefined) entries.set(name, child);
    }
  return Object.fromEntries(entries);
}
