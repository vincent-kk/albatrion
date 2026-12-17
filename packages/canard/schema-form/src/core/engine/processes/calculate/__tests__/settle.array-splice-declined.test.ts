import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { find } from '../../../structures/record/navigation';
import { FieldNodeEventType } from '../../../structures/record';
import { WriteOption } from '../../../foundations/types/value';
import {
  dispatchBatch,
  dispatchInsert,
  dispatchMount,
  dispatchPop,
  dispatchRemove,
  dispatchSetValue,
  dispatchVisitSubtree,
  readFieldNodeRevision,
} from '../../dispatch';
import { compareArraySplice } from './fixtures/compareArraySplice';
import type { SpliceStep } from './fixtures/compareArraySplice';
import { expectWrongKindArrayEdits } from './fixtures/expectWrongKindArrayEdits';
import { runOnStepReference } from './fixtures/runOnStepReference';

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

/**
 * Mount an array through the public dispatcher.
 * @param schema - Authored array schema
 * @param input - Source mounted
 * @returns The mounted root
 */
const mounted = (schema: BlueprintSchema, input: unknown): DispatchTestNode => {
  const { root } = createDispatchTree(schema);
  dispatchMount(root, input, WriteOption.Overwrite, { deferValidation: true });
  return root;
};

describe('splice admission declines and the general path settles', () => {
  /** Array item with a virtual tuple over two separately stored members. */
  const virtualSchema: BlueprintSchema = {
    type: 'array',
    items: {
      type: 'object',
      properties: { from: { type: 'string' }, to: { type: 'string' } },
      options: { virtual: { span: { fields: ['from', 'to'] } } },
    },
  };

  it('moves item and virtual-group identities and recomputes positions after a splice', () => {
    runOnStepReference(virtualSchema, () => {
      const root = mounted(virtualSchema, [
        { from: 'a' },
        { to: 'b' },
        { from: 'c', to: 'd' },
      ]);
      const [first, second, third] = root.children!;
      const secondSpan = find(root, '/1/span')!;
      const thirdSpan = find(root, '/2/span')!;

      expect(dispatchRemove(root, 0)).toEqual({ from: 'a' });
      expect(first.isDetached).toBe(true);
      expect(find(root, '/0/span')).toBe(secondSpan);
      expect(find(root, '/1/span')).toBe(thirdSpan);
      expect(secondSpan.__value__).toEqual([undefined, 'b']);
      expect(thirdSpan.__value__).toEqual(['c', 'd']);

      expect(dispatchInsert(root, 1, { from: 'z' })).toBe(3);
      const inserted = find(root, '/1/span')!;
      expect(inserted.__value__).toEqual(['z', undefined]);
      expect(
        readFieldNodeRevision(inserted, FieldNodeEventType.RequestRefresh),
      ).toBe(0);
      expect(find(root, '/2/span')).toBe(thirdSpan);
      expect(dispatchRemove(root, 1)).toEqual({ from: 'z' });
      expect(inserted.isDetached).toBe(true);

      expect(dispatchInsert(root, 0, { from: 'z' })).toBe(3);
      expect(find(root, '/0/span')).not.toBe(inserted);
      expect(find(root, '/1/span')).toBe(secondSpan);
      expect(find(root, '/2/span')).toBe(thirdSpan);
      expect(root.children?.slice(1)).toEqual([second, third]);
      expect(root.__outputValue__).toEqual([
        { from: 'z' },
        { to: 'b' },
        { from: 'c', to: 'd' },
      ]);
    });
  });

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

  it('keeps a misfit through an array edit until a whole write replaces it', () => {
    expectWrongKindArrayEdits(
      [1, 2, 3],
      (root) => {
        const tail = root.children![2];
        expect(dispatchRemove(root, 1)).toBe(2);
        expect(root.children?.[1]).toBe(tail);
        expect(root.__outputValue__).toEqual([null, 3]);
      },
      (root) => {
        expect(dispatchRemove(root, 0)).toBeUndefined();
        expect(root.__outputValue__).toEqual([]);
        expect(dispatchInsert(root, 0, 1)).toBe(1);
        expect(root.__outputValue__).toEqual([1]);
      },
      ['0'],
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

  it('keeps the last position on the pop and append paths and the out-of-range positions as no-ops', () => {
    compareArraySplice(
      { type: 'array', items: { type: 'number' } },
      [1, 2, 3],
      [
        remove(2),
        insert(2, 4),
        remove(3),
        remove(-1),
        remove(1.5),
        insert(4, 5),
        insert(-1, 5),
        insert(0.5, 5),
        { apply: (root) => dispatchRemove(root, 0), splice: true },
      ],
    );
  });
});

describe('positional readers outside the static admission recompute the shifted tail', () => {
  it.each<[string, BlueprintSchema, unknown[]]>([
    [
      'a gate reading a position',
      {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            key: { type: 'number' },
            note: { type: 'string', controls: { active: '../../0/key > 0' } },
          },
        },
      },
      [
        { key: 1, note: 'a' },
        { key: 0, note: 'b' },
        { key: 2, note: 'c' },
      ],
    ],
    [
      'an expression',
      itemsWith({ readOnly: '../flag' }),
      [{ flag: true, field: 1 }, { field: 2 }, { flag: false, field: 3 }],
    ],
    [
      'a derive',
      itemsWith({ derived: '../key + 1' }),
      [{ key: 1 }, { key: 2 }, { key: 3 }],
    ],
    [
      'a watch',
      itemsWith({ watch: ['../key'] }),
      [{ key: 1 }, { key: 2 }, { key: 3 }],
    ],
  ])('%s', (name, schema, input) => {
    const history = () => {
      const root = mounted(schema, input);
      dispatchRemove(root, 0);
      dispatchInsert(root, 0, input[0]);
    };
    // A `readOnly` expression on an item field is outside the reference's subset.
    if (name === 'an expression') history();
    else runOnStepReference(schema, history);
  });
});

describe('the splice admission reads the shared static admission and the tail', () => {
  it('the application alone publishes the cut prefix, the shifted tail and a dense snapshot before selection runs', () => {
    const splice = (edit: (root: DispatchTestNode) => unknown) => {
      const root = mounted(
        { type: 'array', items: { type: 'number' } },
        [1, 2, 3, 4, 5],
      );
      const before = [...root.children!];
      const removed = edit(root);
      return {
        removed,
        before,
        keys: Object.keys(root.__childrenByName__!),
        childrenByName: Object.values(root.__childrenByName__!),
        children: root.children,
        count: root.__itemCount__,
      };
    };
    const removal = splice((root) => dispatchRemove(root, 1));
    const kept = [0, 2, 3, 4].map((position) => removal.before[position]);
    expect(removal.removed).toBe(2);
    expect(removal.keys).toEqual(['0', '1', '2', '3']);
    expect(removal.childrenByName).toEqual(kept);
    expect(removal.children).toEqual(kept);
    expect(removal.count).toBe(4);

    const insertion = splice((root) => dispatchInsert(root, 2, 9));
    expect(insertion.keys).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(insertion.children).toEqual(insertion.childrenByName);
    expect(
      insertion.children!.filter((child, position) =>
        position === 2
          ? false
          : child !== insertion.before[position < 2 ? position : position - 1],
      ),
    ).toEqual([]);
    expect(insertion.before).not.toContain(insertion.children![2]);
  });
});
