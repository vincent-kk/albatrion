import type { BlueprintChildEntry } from '../../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Create the record of one arriving occurrence through the tree's node creator.
 * @param host - Parent the record belongs to; its runtime supplies the creator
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
