import { expect, vi } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';
import {
  dispatchMount,
  subscribeFieldNode,
} from '@/schema-form/core/engine/processes/dispatch';
import type { FormErrorCode } from '@/schema-form/errors';

import type { PlainNode } from '../../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../../__tests__/fixtures/createTestTree';
import { followStepReference } from './followStepReference';
import { observeArraySelection } from './observeArraySelection';
import { observeDetachedReads } from './observeDetachedReads';
import { pinPresentReadings } from './pinPresentReadings';

/**
 * Run public writes on one tree and compare every settled operation with the model's reference on the same form
 * and operations; pin the readings the reference does not publish (results, deliveries, error records, settlement
 * observations and departed reads) as a snapshot of the present engine.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Initial source mounted before the measured history
 * @param steps - Public writes; `reuse` labels a write that keeps the array's selection and is not asserted
 * @param mountFailure - Code the initial mount must throw after committing its tree, as a caller that catches it continues; omit when the mount must succeed
 * @returns The tree after its history
 */
export const compareArraySelection = (
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly { apply: (root: PlainNode) => unknown; reuse: boolean }[],
  mountFailure?: FormErrorCode,
): PlainNode => {
  const follower = followStepReference(schema);
  try {
    const { root } = createTestTree(schema);
    const delivered: unknown[] = [];
    const report = vi.fn();
    root.runtime.validationMode = 0;
    root.runtime.errorReporter = { hasConsumer: () => true, report };
    const listen = (node: PlainNode) =>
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
    const mount = () =>
      dispatchMount(root, input, WriteOption.Overwrite, {
        deferValidation: true,
      });
    if (mountFailure === undefined) mount();
    else expect(mount).toThrow(expect.objectContaining({ code: mountFailure }));
    follower.check();
    const history: unknown[] = [];
    for (const step of steps) {
      delivered.length = 0;
      report.mockClear();
      const former = [...(root.children ?? [])];
      let result: unknown;
      try {
        result = step.apply(root);
      } catch (error) {
        // A failed assertion inside a step is the test's verdict, not a result to pin.
        if (error instanceof Error && error.name === 'AssertionError')
          throw error;
        result = error;
      }
      follower.check();
      history.push({
        result,
        delivered: [...delivered],
        records: [...report.mock.calls],
        settlement: observeArraySelection(root),
        departed: observeDetachedReads(former),
      });
    }
    pinPresentReadings({
      reference: { compared: follower.compared, outside: follower.outside },
      history,
    });
    return root;
  } finally {
    follower.restore();
  }
};
