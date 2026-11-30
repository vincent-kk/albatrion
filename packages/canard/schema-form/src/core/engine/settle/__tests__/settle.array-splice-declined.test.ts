import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DispatchTestNode } from '../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../blueprint';
import { WriteOption } from '../../types/value';
import {
  dispatchBatch,
  dispatchInsert,
  dispatchPop,
  dispatchRemove,
  dispatchSetValue,
  dispatchVisitSubtree,
} from '../../write';
import { compareArraySplice } from './fixtures/compareArraySplice';
import type { SpliceStep } from './fixtures/compareArraySplice';

afterEach(() => vi.restoreAllMocks());

/** Object items whose third field carries the given controls. */
const itemsWith = (controls: Record<string, unknown>): BlueprintSchema => ({
  type: 'array',
  items: {
    type: 'object',
    properties: {
      flag: { type: 'boolean' },
      key: { type: 'number' },
      field: { type: 'number', controls },
    },
  },
});

/** Remove at a position on the general path. */
const remove = (index: number): SpliceStep => ({
  apply: (root) => dispatchRemove(root, index),
  splice: false,
});

/** Insert a value at a position on the general path. */
const insert = (index: number, value: unknown): SpliceStep => ({
  apply: (root) => dispatchInsert(root, index, value),
  splice: false,
});

/** The array declared under the name `list` in the root object. */
const listOf = (root: DispatchTestNode): DispatchTestNode =>
  root.children!.find((child) => child.name === 'list')!;


describe('splice admission declines and the general path settles', () => {
  it.each<[string, BlueprintSchema, unknown, unknown]>([
    [
      'gate',
      itemsWith({ active: '../flag' }),
      [{ flag: true, field: 1 }, { flag: true }, { flag: false, field: 3 }],
      { flag: true, field: 9 },
    ],
    [
      'derive',
      itemsWith({ derived: '../key + 1' }),
      [{ key: 1 }, { key: 2 }, { key: 3 }],
      { key: 9 },
    ],
    [
      'watch',
      itemsWith({ watch: ['../key'] }),
      [{ key: 1 }, { key: 2 }, { key: 3 }],
      { key: 9 },
    ],
    [
      'expression',
      itemsWith({ readOnly: '../flag' }),
      [{ flag: true }, {}, { flag: false }],
      { flag: true },
    ],
    [
      'state',
      itemsWith({ disabled: true }),
      [{ key: 1 }, { key: 2 }, { key: 3 }],
      { key: 9 },
    ],
    [
      'injectTo',
      itemsWith({ injectTo: (value: unknown) => ({ '../key': value }) }),
      [{ field: 1 }, { field: 2 }, { field: 3 }],
      { field: 9 },
    ],
    [
      'virtual',
      {
        type: 'array',
        items: {
          type: 'object',
          properties: { from: { type: 'string' }, to: { type: 'string' } },
          options: { virtual: { span: { fields: ['from', 'to'] } } },
        },
      },
      [{ from: 'a' }, { to: 'b' }, { from: 'c', to: 'd' }],
      { from: 'z' },
    ],
    [
      'omitTrailingEmpty',
      {
        type: 'array',
        items: { type: 'number' },
        options: { omitTrailingEmpty: true },
      },
      [1, 2, null],
      4,
    ],
    [
      'tuple position',
      {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'boolean' },
      },
      ['a', 1, true, false],
      true,
    ],
    [
      'untemplated position and extras',
      { type: 'array', prefixItems: [{ type: 'string' }], items: false },
      ['a', 'x', 'y'],
      'z',
    ],
    [
      'terminal array',
      { type: 'array', items: { type: 'number' }, options: { terminal: true } },
      [1, 2, 3],
      4,
    ],
  ])('%s', (_, schema, input, value) => {
    compareArraySplice(schema, input, [
      remove(0),
      insert(1, value),
      remove(1),
      insert(0, value),
    ]);
  });

  it.each<[string, BlueprintSchema, unknown]>([
    [
      'oneOf',
      {
        type: 'object',
        properties: { branch: { type: 'string' } },
        oneOf: [
          {
            properties: {
              branch: { const: 'a' },
              list: { type: 'array', items: { type: 'number', minimum: 0 } },
            },
          },
          {
            properties: {
              branch: { const: 'b' },
              list: { type: 'array', items: { type: 'number', maximum: 100 } },
            },
          },
        ],
      },
      { branch: 'a', list: [1, 2, 3, 4] },
    ],
    [
      'anyOf',
      {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'number' } } },
        anyOf: [{ properties: { list: { minItems: 1 } } }],
      },
      { list: [10, 20, 30, 40] },
    ],
    [
      'if then',
      {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'number' } } },
        if: { properties: { list: { minItems: 1 } } },
        then: {},
      },
      { list: [100, 200, 300, 400] },
    ],
  ])('an array inside a %s branch schema', (_, schema, input) => {
    compareArraySplice(
      schema,
      input,
      [
        {
          apply: (root) => dispatchRemove(listOf(root), 0),
          splice: false,
        },
        {
          apply: (root) => dispatchInsert(listOf(root), 1, 9),
          splice: false,
        },
        {
          apply: (root) => dispatchRemove(listOf(root), 1),
          splice: false,
        },
        {
          apply: (root) => dispatchInsert(listOf(root), 0, 8),
          splice: false,
        },
      ],
      listOf,
    );
  });

  it('a detached array write is inert and the next live operation is admitted', () => {
    let removed: DispatchTestNode | undefined;
    compareArraySplice(
      {
        type: 'array',
        items: { type: 'array', items: { type: 'number' } },
      },
      [[1, 2], [3, 4, 5], [6]],
      [
        {
          apply: (root) => {
            removed = root.children![1];
            return dispatchRemove(root, 1);
          },
          splice: true,
        },
        { apply: () => dispatchRemove(removed!, 0), splice: false },
        { apply: () => dispatchInsert(removed!, 0, 7), splice: false },
        { apply: (root) => dispatchPop(root), splice: false },
        {
          apply: () => {
            const written = dispatchSetValue(
              removed!,
              [8, 9],
              WriteOption.Overwrite,
            );
            return written;
          },
          splice: false,
        },
        {
          apply: (root) => {
            return dispatchInsert(root, 0, [0]);
          },
          splice: true,
        },
      ],
    );
  });

  it('a retained misfit and a wrong-kind host source', () => {
    compareArraySplice(
      { type: 'array', items: { type: 'number' } },
      [1, 2, 3],
      [
        {
          apply: (root) =>
            dispatchSetValue(root.children![0], 'text', WriteOption.Overwrite),
          splice: false,
        },
        remove(1),
        {
          apply: (root) => dispatchSetValue(root, null, WriteOption.Overwrite),
          splice: false,
        },
        remove(0),
        insert(0, 1),
      ],
    );
  });

  it('a batch and a visit walk', () => {
    compareArraySplice(
      { type: 'array', items: { type: 'number' } },
      [1, 2, 3, 4],
      [
        {
          apply: (root) => dispatchBatch(root, () => dispatchRemove(root, 0)),
          splice: false,
        },
        {
          apply: (root) =>
            dispatchVisitSubtree(root, (node) => {
              if (node === root) dispatchInsert(root, 1, 9);
            }),
          splice: false,
        },
        { apply: (root) => dispatchRemove(root, 1), splice: true },
      ],
    );
  });

  it('a tail that fails the check declines before application and the same call commits once on the general path', () => {
    // Shipping-path mutation checks exclude the independent verification replay.
    const { candidate } = compareArraySplice(
      { type: 'array', items: { type: 'number' } },
      [1, 2, 3, 4],
      [
        {
          apply: (root) => {
            const children = [...root.children!];
            [children[2], children[3]] = [children[3], children[2]];
            root.children = children;
            const commit = root.runtime.commitNumber ?? 0;
            const removed = dispatchRemove(root, 1);
            expect(root.runtime.commitNumber).toBe(commit + 1);
            return removed;
          },
          splice: false,
        },
        { apply: (root) => dispatchRemove(root, 0), splice: true },
      ],
    );
    expect(candidate.__outputValue__).toEqual([3, 4]);
  });
});
