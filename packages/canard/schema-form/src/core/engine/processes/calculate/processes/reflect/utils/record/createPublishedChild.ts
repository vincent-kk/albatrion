import type { BlueprintChildEntry } from '../../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Create one occurrence and assign a never-reused key under an array branch.
 * @param host - Parent whose array key counter owns item identity
 * @param entry - Declared blueprint position
 * @returns New detached-from-shape occurrence
 */
export const createPublishedChild = <Self extends FieldNodeRecord<Self>>(
  host: Self,
  entry: BlueprintChildEntry,
): Self => {
  const child = host.runtime.nodeFactory(entry, host, host.runtime);
  return child;
};
