import type { PlainNode } from '../../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../../__tests__/fixtures/createTestTree';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import type { ArrayOperation } from '../../../../structures/record';
import { WriteOption } from '../../../../foundations/types/value';
import { subscribeFieldNode } from '../../../dispatch';
import { settleFieldNodeItems, settleFieldNodeMount } from '../../processes/translate';
import { followStepReference } from './followStepReference';
import { observeDetachedReads } from './observeDetachedReads';
import { pinPresentReadings } from './pinPresentReadings';

/**
 * Mount a root array, apply one array verb through the settlement entry and compare both operations with the model's
 * reference; pin what the reference does not publish (the verb's result, deliveries and departed items' reads).
 * @param schema - Authored array schema of the tree and the reference
 * @param input - Source mounted before the verb
 * @param edit - Array verb applied to the root
 * @param prepare - Optional public setup applied after the mount, before the children are recorded
 * @returns The root, the children it held before the verb and the verb's result
 */
export const replayArrayEdit = (
  schema: BlueprintSchema,
  input: unknown,
  edit: ArrayOperation,
  prepare?: (root: PlainNode) => void,
): { actual: PlainNode; former: PlainNode[]; result: unknown } => {
  const follower = followStepReference(schema);
  try {
    const { root } = createTestTree(schema);
    const delivered: unknown[] = [];
    const listen = (node: PlainNode) =>
      subscribeFieldNode(node, (event) => delivered.push([node.path, event]));
    listen(root);
    const factory = root.runtime.nodeFactory;
    root.runtime.nodeFactory = (entry, parent, runtime) => {
      const node = factory(entry, parent, runtime);
      listen(node);
      return node;
    };
    settleFieldNodeMount(root, input, WriteOption.Overwrite);
    prepare?.(root);
    follower.check();
    const former = [...(root.children ?? [])];
    delivered.length = 0;
    const result = settleFieldNodeItems(root, edit);
    follower.check();
    pinPresentReadings({
      reference: { compared: follower.compared, outside: follower.outside },
      result,
      delivered,
      departed: observeDetachedReads(former),
    });
    return { actual: root, former, result };
  } finally {
    follower.restore();
  }
};
