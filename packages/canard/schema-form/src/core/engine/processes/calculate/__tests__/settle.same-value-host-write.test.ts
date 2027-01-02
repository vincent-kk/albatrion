import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { FieldNodeEventType } from '../../../structures/record';
import { WriteOption } from '../../../foundations/types/value';
import {
  dispatchMount,
  dispatchSetValue,
  dispatchWriteInput,
  subscribeFieldNode,
} from '../../dispatch';
import { replaySameValueWrites } from './fixtures/replaySameValueWrites';
import { runOnStepReference } from './fixtures/runOnStepReference';

afterEach(() => vi.restoreAllMocks());

/** Static host with every leaf kind, a defaulted leaf, a nullable leaf, a nested object and an array. */
const HOST: BlueprintSchema = {
  type: 'object',
  properties: {
    a: { type: 'number' },
    b: { type: 'string', default: 'bee' },
    c: { type: 'boolean' },
    d: { type: ['string', 'null'] },
    n: {
      type: 'object',
      properties: { x: { type: 'number' }, y: { type: 'string' } },
    },
    list: { type: 'array', items: { type: 'number' } },
  },
};

/** Root holding the host beside a sibling leaf. */
const SCHEMA: BlueprintSchema = {
  type: 'object',
  properties: { h: HOST, s: { type: 'string' } },
};

/** Mounted source with every host key present. */
const INPUT = {
  h: {
    a: 1,
    b: 'b',
    c: true,
    d: null,
    n: { x: 1, y: 'y' },
    list: [1, 2, 3],
  },
  s: 's',
};

/** Flat static object with a number, a number that may hold NaN and a nullable string. */
const FLAT: BlueprintSchema = {
  type: 'object',
  properties: {
    zero: { type: 'number' },
    nan: { type: 'number' },
    d: { type: ['string', 'null'] },
  },
};

/**
 * Read a live child by name.
 * @param node - Branch host
 * @param name - Declared child name
 * @returns The child record
 */
const at = (node: DispatchTestNode, name: string): DispatchTestNode =>
  node.__childrenByName__![name];

/**
 * Read a host's current output value as a plain object.
 * @param node - Object host
 * @returns Its output value
 */
const outputValueOf = (node: DispatchTestNode): Record<string, unknown> =>
  Object(node.__outputValue__);

describe('whole and merge writes that repeat or change values of a host or the root', () => {
  it('writes the same reference back to an object host, setValue(getValue())', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) => dispatchSetValue(at(root, 'h'), at(root, 'h').__outputValue__),
    ]);
  });

  it('changes one key of an object host with the nested object kept by reference', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) =>
        dispatchSetValue(at(root, 'h'), {
          ...outputValueOf(at(root, 'h')),
          a: 2,
        }),
    ]);
  });

  it('changes every key of an object host, nested object and array included', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) =>
        dispatchSetValue(at(root, 'h'), {
          a: 9,
          b: 'z',
          c: false,
          d: 'd',
          n: { x: 9, y: 'z' },
          list: [7, 8, 9],
        }),
    ]);
  });

  it('gives a nested object the same content in a new reference', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) => {
        const value = outputValueOf(at(root, 'h'));
        dispatchSetValue(at(root, 'h'), {
          ...value,
          n: { ...Object(value.n) },
          list: [...Object(value.list)],
        });
      },
    ]);
  });

  it('keeps the reduced host by reference and refreshes only on a changed output', () => {
    runOnStepReference(SCHEMA, () => {
      const { root } = createDispatchTree(SCHEMA);
      dispatchMount(root, INPUT);
      const host = at(root, 'h');
      const small = { ...INPUT, h: { a: 1, b: 'b' } };
      const larger = { ...INPUT, h: { ...INPUT.h, n: { x: 1 } } };
      const changes: unknown[] = [];
      const valueAndRefresh =
        FieldNodeEventType.UpdateValue | FieldNodeEventType.RequestRefresh;
      subscribeFieldNode(root, (event) => {
        if (event.type & valueAndRefresh) changes.push(event);
      });

      dispatchSetValue(host, small.h);
      const value = host.__value__;
      expect(root.__outputValue__).toEqual(small);
      dispatchSetValue(host, host.__outputValue__);
      expect(host.__value__).toBe(value);
      expect(changes).toHaveLength(1);
      dispatchSetValue(host, larger.h);
      expect(root.__outputValue__).toEqual(larger);
      expect(changes).toEqual([
        expect.objectContaining({
          type: valueAndRefresh,
          payload: {
            [FieldNodeEventType.UpdateValue]: {
              previous: { value: INPUT, outputValue: INPUT },
              current: { value: small, outputValue: small },
            },
          },
        }),
        expect.objectContaining({
          type: valueAndRefresh,
          payload: {
            [FieldNodeEventType.UpdateValue]: {
              previous: { value: small, outputValue: small },
              current: { value: larger, outputValue: larger },
            },
          },
        }),
      ]);
    });
  });

  it('falls back on an explicit undefined and on an undeclared key', async () => {
    await replaySameValueWrites(FLAT, { zero: 0, nan: 1, d: null }, [
      (root) => dispatchSetValue(root, { zero: 0, nan: undefined, d: null }),
      (root) => dispatchSetValue(root, { zero: 0, d: null, z: 1 }),
    ]);
  });

  it('writes -0 and a nullable null over equal source values, then a NaN that leaves a misfit path', async () => {
    await replaySameValueWrites(FLAT, { zero: 0, nan: 1, d: null }, [
      (root) => dispatchSetValue(root, { zero: -0, nan: 1, d: null }),
      (root) => dispatchSetValue(root, { zero: 0, nan: 1, d: 'x' }),
      (root) => dispatchSetValue(root, { zero: 0, nan: Number.NaN, d: 'x' }),
      (root) => dispatchSetValue(root, { zero: 0, nan: Number.NaN, d: 'x' }),
    ]);
  });

  it('writes an array of the same length: same reference, one item, every item, then other lengths', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) => {
        const list = at(at(root, 'h'), 'list');
        dispatchSetValue(list, list.__outputValue__);
      },
      (root) => dispatchSetValue(at(at(root, 'h'), 'list'), [1, 9, 3]),
      (root) => dispatchSetValue(at(at(root, 'h'), 'list'), [4, 5, 6]),
      (root) => dispatchSetValue(at(at(root, 'h'), 'list'), [4, 5]),
      (root) => dispatchSetValue(at(at(root, 'h'), 'list'), [4, 5, 6, 7]),
    ]);
  });

  it('writes an array of objects of the same length with one nested change and a hole', async () => {
    const items = Array.from({ length: 4 }, (_, index) => ({
      v: index,
      w: '' + index,
    }));
    const sparse: unknown[] = [...items];
    delete sparse[2];
    await replaySameValueWrites(
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { v: { type: 'number' }, w: { type: 'string' } },
        },
      },
      items,
      [
        (root) =>
          dispatchSetValue(
            root,
            items.map((item, index) =>
              index === 1 ? { ...item, v: 10 } : item,
            ),
          ),
        (root) => dispatchSetValue(root, root.__outputValue__),
        (root) => dispatchSetValue(root, sparse),
      ],
    );
  });

  it('merges one key, a nested key and the same value', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) => dispatchSetValue(at(root, 'h'), { a: 5 }, WriteOption.Merge),
      (root) =>
        dispatchSetValue(at(root, 'h'), { n: { x: 6 } }, WriteOption.Merge),
      (root) =>
        dispatchSetValue(at(root, 'h'), { a: 5, c: true }, WriteOption.Merge),
    ]);
  });

  it('falls back on a merge that adds or clears a key', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) =>
        dispatchSetValue(at(root, 'h'), { a: undefined }, WriteOption.Merge),
      (root) => dispatchSetValue(at(root, 'h'), { a: 3 }, WriteOption.Merge),
    ]);
  });

  it('writes the root whole with one key changed and then its own value back', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) => dispatchSetValue(root, { ...outputValueOf(root), s: 't' }),
      (root) => dispatchSetValue(root, root.__outputValue__),
    ]);
  });

  it('overwrites an object host through the input binding', async () => {
    await replaySameValueWrites(SCHEMA, INPUT, [
      (root) =>
        dispatchWriteInput(
          at(root, 'h'),
          { ...outputValueOf(at(root, 'h')), a: 3 },
          WriteOption.Overwrite,
        ),
      (root) =>
        dispatchWriteInput(at(root, 'h'), at(root, 'h').__outputValue__),
    ]);
  });

  it('keeps the defaulted leaf and its default source across same-value writes', async () => {
    await replaySameValueWrites(SCHEMA, { h: { a: 1 } }, [
      (root) => dispatchSetValue(at(root, 'h'), at(root, 'h').__outputValue__),
      (root) =>
        dispatchSetValue(at(root, 'h'), {
          ...outputValueOf(at(root, 'h')),
          a: 2,
        }),
    ]);
  });
});
