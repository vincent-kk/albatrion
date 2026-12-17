import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import { WriteOption } from '../../../foundations/types/value';
import {
  dispatchMount,
  dispatchSetValue,
  readFieldNodeRevision,
  subscribeFieldNode,
} from '../../dispatch';
import { runOnStepReference } from './fixtures/runOnStepReference';

afterEach(() => vi.restoreAllMocks());

/**
 * Build a finite object tree with four children per host and defaulted string leaves.
 * @param depth - Host levels above the leaves; depth 3 has 85 fields
 * @returns The authored schema
 */
const nested = (depth: number): BlueprintSchema =>
  depth === 0
    ? { type: 'string', default: 'before' }
    : {
        type: 'object',
        properties: Object.fromEntries(
          Array.from({ length: 4 }, (_, index) => [
            'n' + index,
            nested(depth - 1),
          ]),
        ),
      };

/**
 * Replace every leaf while retaining the shape and all current child names.
 * @param value - Current output of a host or a leaf
 * @returns The same shape with every leaf suffixed
 */
const changed = (value: unknown): unknown =>
  value && typeof value === 'object'
    ? Object.fromEntries(
        Object.entries(value).map(([name, child]) => [name, changed(child)]),
      )
    : String(value) + '-changed';

/**
 * Record the live tree in its document order.
 * @param node - Host whose subtree is listed
 * @returns The host followed by its descendants
 */
const nodesOf = (node: DispatchTestNode): DispatchTestNode[] => [
  node,
  ...(node.children ?? []).flatMap(nodesOf),
];

describe('whole writes over a root or a host', () => {
  it.each([2, 3])(
    'replaces every leaf twice at depth %i, as the reference does',
    (depth) => {
      const schema = nested(depth);
      runOnStepReference(schema, () => {
        const { root } = createDispatchTree(schema);
        dispatchMount(root, undefined);
        for (let round = 0; round < 2; round++) {
          const next = changed(root.__outputValue__);
          dispatchSetValue(root, next);
          expect(root.__outputValue__).toEqual(next);
        }
      });
    },
  );

  it('preserves ordered payloads, revisions and values, including same leaves', () => {
    const schema = nested(3);
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const nodes = nodesOf(root);
      const events: unknown[] = [];
      for (const node of nodes) {
        expect(readFieldNodeRevision(node)).toBe(1);
        expect(
          readFieldNodeRevision(node, FieldNodeEventType.RequestRefresh),
        ).toBe(0);
        subscribeFieldNode(node, (event) => events.push([node.path, event]));
      }

      const writeEvent = (
        node: DispatchTestNode,
        current = changed(node.__value__),
      ) => {
        const previous = node.__value__;
        return [
          node.path,
          {
            type:
              FieldNodeEventType.UpdateValue | FieldNodeEventType.RequestRefresh,
            payload: {
              [FieldNodeEventType.UpdateValue]:
                node.behavior.strategy === 'branch'
                  ? {
                      previous: { value: previous, outputValue: previous },
                      current: { value: current, outputValue: current },
                    }
                  : { previous, current },
            },
            options: {
              [FieldNodeEventType.UpdateValue]: { source: 'callerReplace' },
            },
          },
        ];
      };

      const next = changed(root.__outputValue__);
      const firstWrite = nodes.map((node) => writeEvent(node));
      dispatchSetValue(root, next);
      expect(events.splice(0)).toEqual(firstWrite);
      expect(root.__value__).toEqual(next);
      expect(root.__outputValue__).toEqual(next);

      dispatchSetValue(root, root.__outputValue__);
      expect(events).toEqual([]);

      const branch = root.children![1];
      const subtree = nodesOf(branch);
      const branchValue = changed(branch.__outputValue__);
      const finalValue = Object.assign({}, next, { n1: branchValue });
      const secondWrite = [
        writeEvent(root, finalValue),
        ...subtree.map((node) => writeEvent(node)),
      ];
      dispatchSetValue(branch, branchValue);
      expect(events).toEqual(secondWrite);
      expect(root.__value__).toEqual(finalValue);
      expect(root.__outputValue__).toEqual(finalValue);
      for (const node of nodes)
        expect(readFieldNodeRevision(node)).toBe(
          node === root || subtree.includes(node) ? 5 : 3,
        );
    });
  });

  it('merges a whole changed tree into the root', () => {
    const schema = nested(3);
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const next = changed(root.__outputValue__);
      dispatchSetValue(root, next, WriteOption.Merge);
      expect(root.__outputValue__).toEqual(next);
    });
  });

  it('does not change an unchanged leaf or the sibling subtree when a host is overwritten with its own value', () => {
    const schema = nested(3);
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, undefined);
      const sibling = root.children![3];
      const previous = sibling.__outputValue__;
      const host = root.children![0];
      const unchanged = host.children![0];
      const revision = readFieldNodeRevision(unchanged);
      dispatchSetValue(host, host.__outputValue__);
      expect(readFieldNodeRevision(unchanged)).toBe(revision);
      expect(sibling.__outputValue__).toBe(previous);
      expect(root.__outputValue__).toEqual(root.__value__);
    });
  });
});
