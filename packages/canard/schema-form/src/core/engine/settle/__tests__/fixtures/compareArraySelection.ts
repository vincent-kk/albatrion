import { expect, vi } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import { WriteOption } from '@/schema-form/core/engine/types/value';
import {
  dispatchMount,
  subscribeFieldNode,
} from '@/schema-form/core/engine/write';
import type { FormErrorCode } from '@/schema-form/errors';

import type { PlainNode } from '../../../__tests__/fixtures/createPlainNode';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { observeArraySelection } from './observeArraySelection';
import { observeDetachedReads } from './observeDetachedReads';

/**
 * Compare identical public writes on two independently owned trees.
 * @param schema - Authored declarations shared by independently owned trees
 * @param input - Initial source mounted before the measured history
 * @param steps - Public writes; `reuse` labels a write that keeps the array's selection and is not asserted
 * @param mountFailure - Code the initial mount must throw after committing its tree, as a caller that catches it continues; omit when the mount must succeed
 * @returns Candidate tree after matching values, deliveries, records and departures
 */
export const compareArraySelection = (
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly { apply: (root: PlainNode) => unknown; reuse: boolean }[],
  mountFailure?: FormErrorCode,
): PlainNode => {
  const observations: unknown[][] = [];
  let candidate: PlainNode | undefined;
  for (let run = 0; run < 2; run++) {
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
    const history: unknown[] = [];
    for (const step of steps) {
      delivered.length = 0;
      report.mockClear();
      const former = [...(root.children ?? [])];
      let result: unknown;
      try {
        result = step.apply(root);
      } catch (error) {
        result = error;
      }
      history.push({
        result,
        delivered: [...delivered],
        records: [...report.mock.calls],
        settlement: observeArraySelection(root),
        departed: observeDetachedReads(former),
      });
    }
    observations.push(history);
    candidate ??= root;
  }
  expect(observations[0]).toEqual(observations[1]);
  if (!candidate) throw new Error('Candidate history was not run');
  return candidate;
};
