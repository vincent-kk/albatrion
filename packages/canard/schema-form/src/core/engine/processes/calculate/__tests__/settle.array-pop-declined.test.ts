import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { find } from '../../../structures/record/navigation';
import {
  dispatchBatch,
  dispatchMount,
  dispatchPop,
  dispatchRemove,
  dispatchVisitSubtree,
} from '../../dispatch';
import { compareArrayPop } from './fixtures/compareArrayPop';
import { compareSettlementReading } from './fixtures/compareSettlementReading';
import { expectWrongKindArrayEdits } from './fixtures/expectWrongKindArrayEdits';
import { followWaveReference } from './fixtures/followWaveReference';
import { runOnStepReference } from './fixtures/runOnStepReference';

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

describe('pop admission declines and the general path settles', () => {
  /** Array item with a virtual tuple over two separately stored members. */
  const virtualSchema: BlueprintSchema = {
    type: 'array',
    items: {
      type: 'object',
      properties: { from: { type: 'string' }, to: { type: 'string' } },
      options: { virtual: { span: { fields: ['from', 'to'] } } },
    },
  };

  it('settles both pops of object items with virtual members and retires their tuples', () => {
    const compare = vi.fn(compareSettlementReading);
    runOnStepReference(
      virtualSchema,
      () => {
        const { root } = createDispatchTree(virtualSchema);
        dispatchMount(root, [{ from: 'a' }, { to: 'b' }]);
        const first = root.children![0];
        const second = root.children![1];
        const secondSpan = find(root, '/1/span')!;
        const firstSpan = find(root, '/0/span')!;
        expect(secondSpan.__value__).toEqual([undefined, 'b']);
        expect(dispatchPop(root)).toEqual({ to: 'b' });
        expect(root.children).toEqual([first]);
        expect(second.isDetached).toBe(true);
        expect(secondSpan.isDetached).toBe(true);
        expect(secondSpan.__value__).toEqual([undefined, 'b']);
        expect(find(root, '/0/span')).toBe(firstSpan);
        expect(firstSpan.__value__).toEqual(['a', undefined]);
        expect(dispatchPop(root)).toEqual({ from: 'a' });
        expect(firstSpan.isDetached).toBe(true);
        expect(root.__outputValue__).toEqual([]);
      },
      { compare },
    );
    expect(compare).toHaveBeenCalledTimes(3);
  });

  it.each<[string, BlueprintSchema, unknown, typeof followWaveReference?]>([
    [
      'gate',
      itemsWith({ active: '../flag' }),
      [{ flag: true, field: 1 }, { flag: true }],
    ],
    ['derive', itemsWith({ derived: '../key + 1' }), [{ key: 1 }, { key: 2 }]],
    ['watch', itemsWith({ watch: ['../key'] }), [{ key: 1 }, { key: 2 }]],
    ['expression', itemsWith({ readOnly: '../flag' }), [{ flag: true }, {}]],
    ['state', itemsWith({ disabled: true }), [{ key: 1 }, { key: 2 }]],
    [
      'inject',
      itemsWith({ inject: (value: unknown) => ({ '../key': value }) }),
      [{ field: 1 }, { field: 2 }],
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
      ['a', 1],
      followWaveReference,
    ],
    [
      'untemplated position and extras',
      { type: 'array', prefixItems: [{ type: 'string' }], items: false },
      ['a', 'x', 'y'],
    ],
    [
      'terminal array',
      { type: 'array', items: { type: 'number' }, options: { terminal: true } },
      [1, 2],
    ],
  ])('%s', (_, schema, input, follow) => {
    compareArrayPop(
      schema,
      input,
      [
        { apply: (root) => dispatchPop(root), pop: false },
        { apply: (root) => dispatchPop(root), pop: false },
      ],
      undefined,
      follow,
    );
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
      { list: [10, 20, 30] },
    ],
    [
      'if then',
      {
        type: 'object',
        properties: { list: { type: 'array', items: { type: 'number' } } },
        if: { properties: { list: { minItems: 1 } } },
        then: {},
      },
      { list: [100, 200, 300] },
    ],
  ])('an array inside a %s branch schema', (_, schema, input) => {
    compareArrayPop(
      schema,
      input,
      [
        { apply: (root) => dispatchPop(listOf(root)), pop: false },
        { apply: (root) => dispatchPop(listOf(root)), pop: false },
      ],
      listOf,
    );
  });

  it('a pop from one past the tuple prefix length takes the truncation path and a pop at the prefix length falls back', () => {
    compareArrayPop(
      {
        type: 'array',
        prefixItems: [{ type: 'string' }, { type: 'number' }],
        items: { type: 'boolean' },
      },
      ['a', 1, true],
      [
        { apply: (root) => dispatchPop(root), pop: true },
        { apply: (root) => dispatchPop(root), pop: false },
        { apply: (root) => dispatchPop(root), pop: false },
      ],
      undefined,
      followWaveReference,
    );
  });

  it('a detached array write is inert and the next live operation is admitted', () => {
    let popped: DispatchTestNode | undefined;
    compareArrayPop(
      {
        type: 'array',
        items: { type: 'array', items: { type: 'number' } },
      },
      [[1], [2, 3], [4]],
      [
        { apply: (root) => dispatchPop(root), pop: true },
        {
          apply: (root) => {
            popped = root.children![1];
            return dispatchPop(root);
          },
          pop: true,
        },
        { apply: () => dispatchPop(popped!), pop: false },
        {
          apply: (root) => {
            return dispatchPop(root);
          },
          pop: true,
        },
      ],
    );
  });

  it('keeps a misfit through an array edit until a whole write replaces it', () => {
    expectWrongKindArrayEdits(
      [1, 2, 3],
      (root) => {
        expect(dispatchPop(root)).toBe(3);
        expect(root.__outputValue__).toEqual([undefined, 2]);
      },
      (root) => {
        expect(dispatchPop(root)).toBeUndefined();
        expect(root.__outputValue__).toBeUndefined();
      },
      [],
    );
  });

  it('an empty array, a batch and a visit walk', () => {
    compareArrayPop(
      { type: 'array', items: { type: 'number' } },
      [1, 2, 3],
      [
        {
          apply: (root) => dispatchBatch(root, () => dispatchPop(root)),
          pop: false,
        },
        {
          apply: (root) =>
            dispatchVisitSubtree(root, (node) => {
              if (node === root) dispatchPop(root);
            }),
          pop: false,
        },
        { apply: (root) => dispatchPop(root), pop: true },
        { apply: (root) => dispatchPop(root), pop: false },
        { apply: (root) => dispatchRemove(root, -1), pop: false },
      ],
    );
  });

  it('a selection-time proof failure continues in the general selection and full assembly within the same settlement', () => {
    const { candidate } = compareArrayPop(
      {
        type: 'array',
        items: { type: 'object', properties: { v: { type: 'number' } } },
      },
      [{ v: 1 }, { v: 2 }, { v: 3 }],
      [
        { apply: (root) => dispatchPop(root), pop: true },
        { apply: (root) => dispatchRemove(root, 1), pop: true },
      ],
    );
    expect(candidate.__outputValue__).toEqual([{ v: 1 }]);

    const { root } = createDispatchTree({
      type: 'array',
      items: { type: 'number' },
    });
    dispatchMount(root, [1, 2, 3, 4], {
      deferValidation: true,
    });
    expect(dispatchPop(root)).toBe(4);
    expect(root.__value__).toEqual([1, 2, 3]);
  });
});
