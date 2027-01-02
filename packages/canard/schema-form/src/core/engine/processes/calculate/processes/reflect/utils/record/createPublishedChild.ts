import type { BlueprintChildEntry, BlueprintNode } from '../../../../../../structures/blueprint';
import type { NodeStrategy } from '../../../../../../foundations/types/strategy';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/**
 * Create the record of one arriving occurrence through the tree's node creator.
 * @param host - Parent the record belongs to; its runtime supplies the creator
 * @param entry - Declared blueprint position
 * @param template - The template that the occurrence's reading selected
 * @param strategy - The strategy of the reading
 * @returns New detached-from-shape occurrence
 */
export const createPublishedChild = <Self extends FieldNodeRecord<Self>>(
  host: Self,
  entry: BlueprintChildEntry,
  template: BlueprintNode,
  strategy: NodeStrategy,
): Self => {
  const child = host.runtime.nodeFactory(entry, host, host.runtime, template, strategy);
  return child;
};
