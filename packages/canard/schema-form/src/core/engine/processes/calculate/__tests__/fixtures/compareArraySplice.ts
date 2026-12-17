import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

import { expect, vi } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';
import {
  dispatchMount,
  subscribeFieldNode,
} from '@/schema-form/core/engine/processes/dispatch';

import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../__tests__/fixtures/createDispatchTree';
import { defaultsOf } from './defaultsOf';
import { followStepReference } from './followStepReference';
import { observeArraySelection } from './observeArraySelection';
import { observeDetachedReads } from './observeDetachedReads';
import { pinPresentReadings } from './pinPresentReadings';
import { slotsOf } from './slotsOf';

/** One public write; every operation it settles is replayed on the model's reference. */
export interface SpliceStep {
  /** Public verb or write; its return value is compared. */
  apply: (root: DispatchTestNode) => unknown;
  /** Whether the step moves items inside the list; it labels the step and is not asserted. */
  splice: boolean;
  /** Whether the step keeps its host's selection; it labels the step and is not asserted. */
  reuse?: boolean;
}

/**
 * Run public writes on one tree and compare every settled operation with the model's reference on the same form
 * and operations. After each step it also checks that containers retained before the step are unchanged, and pins
 * the readings the reference does not publish (results, deliveries with payloads, settlement observations, default
 * sources, departed reads and where every former item now sits) as a snapshot of the present engine.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Source mounted through the public chain before the history
 * @param steps - Writes and whether each must take the splice path
 * @param select - Array host whose retained containers and positions are checked; the root by default
 * @returns The tree after its history
 */
export const compareArraySplice = (
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly SpliceStep[],
  select: (root: DispatchTestNode) => DispatchTestNode = (root) => root,
): { candidate: DispatchTestNode } => {
  const follower = followStepReference(schema);
  try {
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
    follower.check();
    const history: unknown[] = [];
    for (let index = 0; index < steps.length; index++) {
      const step = steps[index];
      delivered.length = 0;
      const host = select(root);
      const children = host.children;
      const formerChildren = [...(children ?? [])];
      const formerKeys = formerChildren.map((child) => readRetiredObservation(child, '__itemKey__'));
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
        // A failed assertion inside a step is the test's verdict, not a result to pin.
        if (error instanceof Error && error.name === 'AssertionError')
          throw error;
        result = error;
      }
      follower.check();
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
        positions: formerChildren.map((child, position) => ({
          at: current.children?.indexOf(child) ?? -1,
          key: readRetiredObservation(child, '__itemKey__') === formerKeys[position],
          name: child.name,
          path: child.path,
          parent: child.__parent__ === current,
          isDetached: child.isDetached,
        })),
      });
    }
    pinPresentReadings({
      reference: { compared: follower.compared, outside: follower.outside },
      history,
    });
    return { candidate: root };
  } finally {
    follower.restore();
  }
};
