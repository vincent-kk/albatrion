import type { BlueprintChildEntry } from '../../../../blueprint';
import type { FieldNodeRecord } from '../../../../record';

/**
 * Create one occurrence and assign a never-reused key under an array branch.
 * @param host - Parent whose array key counter owns item identity
 * @param entry - Declared blueprint position
 * @param isArrayItem - Whether the solved address is an array position
 * @returns New detached-from-shape occurrence
 */
export const createPublishedChild = <Self extends FieldNodeRecord<Self>>(
  host: Self,
  entry: BlueprintChildEntry,
  isArrayItem: boolean,
): Self => {
  const child = host.runtime.nodeFactory(entry, host, host.runtime, isArrayItem);
  if (isArrayItem) child.__itemKey__ = host.__nextItemKey__++;
  return child;
};
