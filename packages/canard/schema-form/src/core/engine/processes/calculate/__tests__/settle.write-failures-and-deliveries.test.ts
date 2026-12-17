import { describe, expect, it } from 'vitest';

import { FieldNodeEventType } from '@/schema-form/core/engine/structures/record';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { writeSettlementFixture } from '../../../__tests__/fixtures/writeSettlementFixture';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeWriteKind, WriteOption } from '../../../foundations/types/value';
import { dispatchMount, dispatchWriteInput, subscribeFieldNode } from '../../dispatch';
import { settleFieldNodeMount } from '../processes/translate';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { readRetainedSlotSource } from './fixtures/readRetainedSlotSource';
import { runOnStepReference } from './fixtures/runOnStepReference';

/** One delivered event with the path of the node that received it. */
interface Delivery {
  /** Path of the receiving node. */
  path: string;
  /** Value-change payload of the event, when it carries one. */
  payload: unknown;
  /** Value-change options of the event, when it carries them. */
  options: unknown;
}

/**
 * Listen to every node of a mounted dispatch tree and record value-change deliveries in order.
 * @param nodes - Nodes to listen to
 * @returns The live list of deliveries
 */
const recordDeliveries = (nodes: readonly DispatchTestNode[]): Delivery[] => {
  const deliveries: Delivery[] = [];
  for (const node of nodes)
    subscribeFieldNode(node, (event) =>
      deliveries.push({
        path: node.path,
        payload: event.payload?.[FieldNodeEventType.UpdateValue],
        options: event.options?.[FieldNodeEventType.UpdateValue],
      }),
    );
  return deliveries;
};

const failingDerive = (message: string): BlueprintSchema => ({
  type: 'object',
  properties: {
    source: { type: 'number' },
    target: {
      type: 'number',
      controls: { derived: `(() => { throw new Error("${message}"); })()` },
    },
  },
});

describe('write deliveries and failures through public entries', () => {
  it('preserves values, delivery payloads and a stable status on singleton input writes', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        value: { type: 'string' },
        sibling: { type: 'number', default: 3 },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { value: 'before' });
      const leaf = getDispatchNode(root, 'value');
      const deliveries = recordDeliveries([root, leaf]);
      let previous = 'before';
      for (const value of ['first', 'later']) {
        deliveries.length = 0;
        expect(() => dispatchWriteInput(leaf, value)).not.toThrow();
        expect(root.__outputValue__).toEqual({ value, sibling: 3 });
        expect(root.runtime.diagnostics.status).toBe('stable');
        const leafDelivery = deliveries.find(({ path }) => path === '/value');
        expect(leafDelivery?.payload).toEqual({ previous, current: value });
        expect(leafDelivery?.options).toEqual({
          source: FieldNodeWriteKind.Input,
        });
        previous = value;
      }
    });
  });

  it('preserves automatic delivery of a derived target', () => {
    const schema: BlueprintSchema = {
      type: 'object',
      properties: {
        source: { type: 'number' },
        target: { type: 'number', controls: { derived: '../source + 1' } },
      },
    };
    runOnStepReference(schema, () => {
      const { root } = createDispatchTree(schema);
      dispatchMount(root, { source: 1 });
      const target = getDispatchNode(root, 'target');
      const deliveries = recordDeliveries([target]);
      dispatchWriteInput(getDispatchNode(root, 'source'), 2);
      expect(root.__outputValue__).toEqual({ source: 2, target: 3 });
      expect(deliveries.map(({ payload }) => payload)).toEqual([
        { previous: 2, current: 3 },
      ]);
      expect(deliveries.map(({ options }) => options)).toEqual([
        { source: FieldNodeWriteKind.Automatic },
      ]);
    });
  });

  it('commits the mount and degrades the status when a derive expression throws', () => {
    const { root } = createTestTree(failingDerive('phase-error'));
    let thrown: unknown;
    try {
      settleFieldNodeMount(root, { source: 1, target: 7 }, WriteOption.Overwrite);
    } catch (error) {
      thrown = error;
    }
    expect(root.__outputValue__).toEqual({ source: 1, target: 7 });
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'expression',
    });
    expect(() => {
      throw thrown;
    }).toThrow('Derive expression failed');
  });

  it('ERROR-004 58C-01 throws from a mount whose derive expression fails', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        source: { type: 'string' },
        bad: {
          type: 'string',
          controls: { derived: '(() => { throw new Error("bad") })()' },
        },
      },
    });
    expect(() =>
      settleFieldNodeMount(root, { source: 'S' }, WriteOption.Overwrite),
    ).toThrow();
  });

  it('finds the identical pending exit when its gate throws in a later wheel', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        t: { type: 'boolean' },
        a: {
          type: 'number',
          default: 1,
          controls: { active: '../t === true' },
        },
        g: {
          type: 'string',
          controls: { active: '@.gate(../a)', unsetOnInactive: true },
        },
      },
    });
    let armed = false;
    root.runtime.context = {
      gate: (a: unknown) => {
        if (a === undefined) return !armed;
        throw new Error('gate');
      },
    };
    settleFieldNodeMount(root, { g: 'G' }, WriteOption.Overwrite);
    const original = root.__childrenByName__!.g;
    armed = true;
    let thrown: unknown;
    try {
      writeSettlementFixture(
        root.__childrenByName__!.t,
        true,
        FieldNodeWriteKind.Input,
        WriteOption.Overwrite,
      );
    } catch (error) {
      thrown = error;
    }
    expect.soft(root.__value__).toEqual({ a: 1, t: true });
    expect.soft(original.isDetached).toBe(true);
    expect.soft(readRetainedSlotSource(root, '/g', 'string')).toBeUndefined();
    expect.soft(root.runtime.diagnostics.status).toBe('degraded');
    expect(() => {
      throw thrown;
    }).toThrow('Gate evaluation failed');
  });
});
