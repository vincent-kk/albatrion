import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import {
  dispatchBatch,
  dispatchPop,
  dispatchPush,
  dispatchVisitSubtree,
} from '../../dispatch';
import { compareArrayAppend } from './fixtures/compareArrayAppend';
import { expectWrongKindArrayEdits } from './fixtures/expectWrongKindArrayEdits';
import { followWaveReference } from './fixtures/followWaveReference';

afterEach(() => vi.restoreAllMocks());

/** Object items whose second field carries the given controls. */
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

/** The array declared under the name `list` in the root object. */
const listOf = (root: DispatchTestNode): DispatchTestNode =>
  root.children!.find((child) => child.name === 'list')!;

describe('append admission declines and the general path settles', () => {
  it('a push at the tuple prefix length takes the append path and one beyond it stays on it', () => {
    compareArrayAppend(
      {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'boolean' },
      },
      ['a', 1],
      [
        { apply: (root) => dispatchPush(root, true), append: true },
        { apply: (root) => dispatchPush(root, false), append: true },
      ],
    );
  });

  it('a detached array write is inert and the next live operation is admitted', () => {
    let popped: DispatchTestNode | undefined;
    compareArrayAppend(
      {
        type: 'array',
        items: { type: 'array', items: { type: 'number' } },
      },
      [[1], [2]],
      [
        {
          apply: (root) => {
            popped = root.children![1];
            return dispatchPop(root);
          },
          append: false,
        },
        { apply: () => dispatchPush(popped!, 5), append: false },
        {
          apply: (root) => {
            expect(root.runtime.misfitPaths.size).toBe(0);
            return dispatchPush(root, [6]);
          },
          append: true,
        },
      ],
    );
  });

  it('a non-root empty array whose output value is omitted, until it holds an item', () => {
    compareArrayAppend(
      {
        type: 'object',
        properties: { rows: { type: 'array', items: { type: 'number' } } },
      },
      { rows: [] },
      [
        {
          apply: (root) => dispatchPush(root.__childrenByName__!.rows, 1),
          append: false,
        },
        {
          apply: (root) => dispatchPush(root.__childrenByName__!.rows, 2),
          append: true,
        },
      ],
      (root) => root.__childrenByName__!.rows,
    );
  });

  it('keeps a misfit through an array edit until a whole write replaces it', () => {
    expectWrongKindArrayEdits(
      [1],
      (root) => {
        expect(dispatchPush(root, 2)).toBe(2);
        expect(root.__outputValue__).toEqual([undefined, 2]);
      },
      (root) => {
        expect(dispatchPush(root, 3)).toBe(1);
        expect(root.__outputValue__).toEqual([3]);
      },
      ['0'],
    );
  });

  it('batch and visit walks keep marking the push', () => {
    compareArrayAppend(
      { type: 'array', items: { type: 'number' } },
      [1],
      [
        {
          apply: (root) => dispatchBatch(root, () => dispatchPush(root, 2)),
          append: false,
        },
        {
          apply: (root) =>
            dispatchVisitSubtree(root, (node) => {
              if (node === root) dispatchPush(root, 3);
            }),
          append: false,
        },
        { apply: (root) => dispatchPush(root, 4), append: true },
      ],
    );
  });

  it.each<[string, BlueprintSchema, unknown, typeof followWaveReference?]>([
    [
      'gate',
      itemsWith({ active: '../flag' }),
      [{ flag: true, field: 1 }],
      followWaveReference,
    ],
    [
      'derive',
      itemsWith({
        derived: '../key === undefined ? undefined : ../key + 1',
      }),
      [{ key: 1 }],
      followWaveReference,
    ],
    [
      'watch',
      itemsWith({ watch: ['../key'] }),
      [{ key: 1 }],
      followWaveReference,
    ],
    [
      'expression',
      itemsWith({ readOnly: '../flag' }),
      [{ flag: true }],
      followWaveReference,
    ],
    [
      'omitTrailingEmpty',
      {
        type: 'array',
        items: { type: 'number' },
        options: { omitTrailingEmpty: true },
      },
      [1, null],
    ],
    [
      'tuple position',
      {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'boolean' },
      },
      [],
      followWaveReference,
    ],
    [
      'untemplated position',
      { type: 'array', prefixItems: [{ type: 'string' }] },
      ['a'],
    ],
    [
      'terminal array',
      { type: 'array', items: { type: 'number' }, options: { terminal: true } },
      [1],
    ],
  ])('%s', (name, schema, input, follow) => {
    const { candidate } = compareArrayAppend(
      schema,
      input,
      [
        { apply: (root) => dispatchPush(root, 2), append: false },
        { apply: (root) => dispatchPush(root), append: false },
      ],
      undefined,
      follow,
    );
    if (!['gate', 'derive', 'watch', 'expression'].includes(name)) return;
    // The pushed number is no object and stays as the source of its row; a row pushed without a value starts as {}.
    expect(candidate.children![1].source).toBe(2);
    expect([...candidate.runtime.misfitPaths]).toStrictEqual(['/1']);
    expect(candidate.children![2].source).toStrictEqual({});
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
      { branch: 'a', list: [1, 2, 3] },
    ],
    [
      'anyOf',
      {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'number' } } },
        anyOf: [{ properties: { list: { minItems: 1 } } }],
      },
      { list: [10, 20] },
    ],
    [
      'if then',
      {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'number' } } },
        if: { properties: { list: { minItems: 1 } } },
        then: {},
      },
      { list: [100] },
    ],
  ])('an array inside a %s branch schema', (_, schema, input) => {
    compareArrayAppend(
      schema,
      input,
      [
        { apply: (root) => dispatchPush(listOf(root), 4), append: false },
        { apply: (root) => dispatchPush(listOf(root)), append: false },
      ],
      listOf,
    );
  });
});
