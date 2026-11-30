import { expect, vi } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';
import { WriteOption } from '@/schema-form/core/engine/types/value';
import {
  dispatchMount,
  subscribeFieldNode,
} from '@/schema-form/core/engine/write';

import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../__tests__/fixtures/createDispatchTree';
import { observeArraySelection } from '../../../__tests__/fixtures/observeArraySelection';
import { observeDetachedReads } from '../../../__tests__/fixtures/observeDetachedReads';
import { defaultsOf } from './defaultsOf';
import { slotsOf } from './slotsOf';

/** One public write applied identically to the candidate and the oracle. */
export interface PopStep {
  /** Public verb or write; its return value is compared. */
  apply: (root: DispatchTestNode) => unknown;
  /** Whether the step removes the last item; it labels the step and is not asserted. */
  pop: boolean;
}

/**
 * Run identical public writes on two independently owned trees.
 * After each step it compares results, deliveries, settlement observations (latent source included), default sources,
 * old-position ownership, departed nodes' detached reads and the contents of every container retained before the step.
 * @param schema - Authored declarations for two independently owned trees
 * @param input - Source mounted through the public chain before the history
 * @param steps - Writes and whether each must take the truncation path
 * @param select - Array host whose retained containers and positions are checked; the root by default
 * @returns The candidate and oracle roots after matching histories
 */
export const compareArrayPop = (
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly PopStep[],
  select: (root: DispatchTestNode) => DispatchTestNode = (root) => root,
): { candidate: DispatchTestNode; oracle: DispatchTestNode } => {
  const histories: unknown[][] = [];
  const roots: DispatchTestNode[] = [];
  for (let run = 0; run < 2; run++) {
    const { root } = createDispatchTree(schema);
    const delivered: unknown[] = [];
    root.runtime.validationMode = 0;
    root.runtime.errorReporter = { hasConsumer: () => true, report: vi.fn() };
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
    dispatchMount(root, input, WriteOption.Overwrite, {
      deferValidation: true,
    });
    const history: unknown[] = [];
    for (let index = 0; index < steps.length; index++) {
      const step = steps[index];
      delivered.length = 0;
      const host = select(root);
      const children = host.children;
      const formerChildren = [...(children ?? [])];
      const value = host.__value__;
      const formerValue = slotsOf(value);
      const outputValue = host.__outputValue__;
      const formerOutputValue = slotsOf(outputValue);
      const snapshot = root.runtime.loadSnapshot;
      const formerSnapshot = structuredClone(snapshot);
      let result: unknown;
      try {
        result = step.apply(root);
      } catch (error) {
        result = error;
      }
      expect(children ? [...children] : children).toEqual(
        children ? formerChildren : children,
      );
      expect(slotsOf(value)).toEqual(formerValue);
      expect(slotsOf(outputValue)).toEqual(formerOutputValue);
      expect(snapshot).toStrictEqual(formerSnapshot);
      const current = select(root);
      history.push({
        result: slotsOf(result),
        delivered: [...delivered],
        settlement: observeArraySelection(root),
        value: slotsOf(current.__value__),
        outputValue: slotsOf(current.__outputValue__),
        defaults: defaultsOf(root),
        departed: observeDetachedReads(formerChildren),
        owners: formerChildren.map(
          (child, index) =>
            current.children?.[index] === child &&
            child.__parent__ === current &&
            !child.isDetached,
        ),
      });
    }
    histories.push(history);
    roots.push(root);
  }
  expect(histories[0]).toEqual(histories[1]);
  return { candidate: roots[0], oracle: roots[1] };
};
