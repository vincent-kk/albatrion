import { expect } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { find } from '@/schema-form/core/engine/structures/record/navigation';
import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';
import { WriteOption } from '@/schema-form/core/engine/foundations/types/value';
import {
  dispatchMount,
  dispatchWriteInput,
  subscribeFieldNode,
} from '@/schema-form/core/engine/processes/dispatch';

import { createDispatchTree } from '../../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../../__tests__/fixtures/createDispatchTree';
import { followStepReference } from './followStepReference';

/** One write; every operation it settles is replayed on the model's reference. */
export type WatchExitStep = WatchExitInput | WatchExitVerb;

/** One input write settled through the public chain. */
export interface WatchExitInput {
  /** Absolute path of the written field. */
  path: string;
  /** Input value written with Overwrite. */
  value: unknown;
}

/** One array verb, or any other public dispatch, settled as one commit. */
export interface WatchExitVerb {
  /** Absolute path of the live field the dispatch targets. */
  path: string;
  /** Dispatch run against the field found at `path` in each tree. */
  apply: (target: DispatchTestNode) => void;
}

/** Observations of one step; the reference publishes none of them except the root output value. */
export interface WatchExitObservation {
  /** Delivered event masks by path, in listener order. */
  delivered: { path: string; type: number }[];
  /** Root output value after the step. */
  outputValue: unknown;
  /** Paths of the live watchers held by the reverse watch index, sorted. */
  watchers: string[];
  /** Paths whose watch values were re-read in this step's commit, sorted. */
  reread: string[];
}

/**
 * Run input writes on one tree and compare every settled operation with the model's reference on the same form and
 * operations. Record the listener events and watch reads separately for assertions about the delivery edge.
 * @param schema - Authored record schema of the tree and the reference
 * @param input - Source mounted through the public chain before the history
 * @param steps - Input writes or dispatches, each settled and delivered before the next
 * @returns Per-step observations of the tree
 */
export const compareWatchExitDeliveries = (
  schema: BlueprintSchema,
  input: unknown,
  steps: readonly WatchExitStep[],
): WatchExitObservation[] => {
  const follower = followStepReference(schema);
  const history: WatchExitObservation[] = [];
  try {
    const { root } = createDispatchTree(schema);
    root.runtime.validationMode = 0;
    const delivered: WatchExitObservation['delivered'] = [];
    const listen = (node: DispatchTestNode) =>
      subscribeFieldNode(node, ({ type }) => {
        delivered.push({ path: node.path, type });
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
    for (const step of steps) {
      delivered.length = 0;
      const target = find(root, step.path);
      if (!target) throw new Error(`No live field at ${step.path}`);
      if ('apply' in step) step.apply(target);
      else {
        dispatchWriteInput(target, step.value, WriteOption.Overwrite);
        expect(
          delivered.some(
            ({ path, type }) =>
              path === step.path &&
              (type & FieldNodeEventType.RequestRefresh) !== 0,
          ),
        ).toBe(false);
      }
      follower.check();
      const commit = root.runtime.commitNumber;
      const watchers: string[] = [];
      const reread: string[] = [];
      for (const node of root.runtime.deliveryWatchIndex?.allNodes ?? []) {
        if (!isRecord(node)) continue;
        watchers.push(node.path);
        if (node.__watchValues__?.commit === commit) reread.push(node.path);
      }
      history.push({
        delivered: [...delivered],
        outputValue: structuredClone(root.__outputValue__),
        watchers: watchers.sort(),
        reread: reread.sort(),
      });
    }
    expect(follower.outside).toBeUndefined();
    expect(follower.compared).toBe(steps.length + 1);
    return history;
  } finally {
    follower.restore();
  }
};

/**
 * Narrow an indexed watcher to a record of the test tree.
 * @param value - Entry of the reverse watch index
 * @returns Whether the entry is a field record
 */
const isRecord = (value: unknown): value is DispatchTestNode =>
  value !== null && typeof value === 'object' && 'runtime' in value;
