import { vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import { ValidationMode } from '../../../../foundations/types/state';
import { WriteOption } from '../../../../foundations/types/value';
import { dispatchMount, subscribeFieldNode } from '../../../dispatch';
import { readFieldNodeDefaultValue, readFieldNodeMisfits } from '../../processes/reflect';
import { followStepReference } from './followStepReference';
import { pinPresentReadings } from './pinPresentReadings';

/**
 * Apply whole or merge writes that repeat or change some values, compare every settled operation with the model's
 * reference, and pin what the reference does not publish: results, deliveries, reports, key order, which values were
 * replaced by a new reference, default sources, misfits and form errors.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Source mounted before the writes
 * @param steps - Public writes, each settled and validated before the next
 */
export const replaySameValueWrites = async (
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly ((root: DispatchTestNode) => unknown)[],
): Promise<void> => {
  const follower = followStepReference(schema);
  try {
    const report = vi.fn();
    const { root } = createDispatchTree(
      schema,
      undefined,
      createTestValidator(),
      {
        hasConsumer: () => true,
        report,
      },
    );
    const delivered: unknown[] = [];
    const listen = (node: DispatchTestNode) =>
      subscribeFieldNode(node, (event) => {
        delivered.push({ path: node.path, event });
      });
    listen(root);
    const factory = root.runtime.nodeFactory;
    root.runtime.nodeFactory = (entry, parent, runtime) => {
      const node = factory(entry, parent, runtime);
      listen(node);
      return node;
    };
    dispatchMount(root, input, WriteOption.Overwrite);
    root.runtime.validationMode = ValidationMode.OnChange;
    await new Promise((resolve) => setImmediate(resolve));
    follower.check();
    const history: unknown[] = [];
    for (const apply of steps) {
      delivered.length = 0;
      report.mockClear();
      const before = new Map(
        nodesOf(root).map((node) => [node.path, node.__value__]),
      );
      let result: unknown;
      try {
        result = apply(root);
      } catch (error) {
        // A failed assertion inside a step is the test's verdict, not a result to pin.
        if (error instanceof Error && error.name === 'AssertionError')
          throw error;
        result = error;
      }
      await new Promise((resolve) => setImmediate(resolve));
      follower.check();
      history.push({
        result,
        delivered: [...delivered],
        records: [...report.mock.calls],
        order: JSON.stringify([root.__value__, root.__outputValue__]),
        nodes: nodesOf(root).map((node) => ({
          path: node.path,
          keys:
            node.__value__ !== null && typeof node.__value__ === 'object'
              ? Object.keys(node.__value__)
              : null,
          copied: before.get(node.path) !== node.__value__,
          defaultValue: JSON.stringify(readFieldNodeDefaultValue(node)),
          misfits: readFieldNodeMisfits(node),
        })),
        errors: root.runtime.globalErrors,
      });
    }
    pinPresentReadings({
      reference: { compared: follower.compared, outside: follower.outside },
      history,
    });
  } finally {
    follower.restore();
  }
};

/**
 * Record the live tree in its document order.
 * @param node - Host whose subtree is listed
 * @returns The host followed by its descendants
 */
const nodesOf = (node: DispatchTestNode): DispatchTestNode[] => [
  node,
  ...(node.children ?? []).flatMap(nodesOf),
];
