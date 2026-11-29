import { describe, expect, it } from 'vitest';

import type { FieldNode } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface';

import type { BlueprintSchema } from '../../blueprint';
import { expectEmptyItem } from './fixtures/expectEmptyItem';
import { mountPublicTree } from './fixtures/mountPublicTree';

/** Mounted public tree with its lookups. */
type Tree = ReturnType<typeof mountPublicTree>;

/**
 * Build a form whose `flag` gates a list of string items that default to 'D'.
 * @param level - `item` gates each item, `array` gates the array, `branch` gates the object holding it
 * @param controls - Further controls of each item
 * @returns The object schema
 */
const gatedList = (
  level: 'item' | 'array' | 'branch',
  controls: Readonly<Record<string, unknown>> = {},
): BlueprintSchema =>
  level === 'branch'
    ? {
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          branch: {
            type: 'object',
            controls: { active: '../flag === true' },
            properties: {
              list: {
                type: 'array',
                items: { type: 'string', default: 'D' },
              },
            },
          },
        },
      }
    : {
        type: 'object',
        properties: {
          flag: { type: 'boolean' },
          list:
            level === 'item'
              ? {
                  type: 'array',
                  items: {
                    type: 'string',
                    default: 'D',
                    controls: { active: '../../flag === true', ...controls },
                  },
                }
              : {
                  type: 'array',
                  controls: { active: '../flag === true' },
                  items: { type: 'string', default: 'D' },
                },
        },
      };

/** An array that clears on exit but keeps each string item's own source. */
const COMPACTING: BlueprintSchema = {
  type: 'object',
  properties: {
    open: { type: 'boolean' },
    list: {
      type: 'array',
      controls: { active: '#/open', unsetOnInactive: true },
      items: { type: 'string', controls: { unsetOnInactive: false } },
    },
  },
};

/**
 * Read the sources of the live items of an array.
 * @param tree - Mounted tree holding a live array at `path`
 * @param path - Array path
 * @returns Each live item's source in index order
 */
const readSources = (tree: Tree, path = '/list') =>
  tree.at(path).children?.map((item: FieldNode) => item.source);

// filid:contract settle-array-empty-item-hidden
describe('hidden array item positions and settlements without the fill', () => {
  it.each([
    [
      'null written to an existing hidden position',
      'item',
      ['x', 'y'],
      false,
      (tree: Tree) => tree.at('/list').setValue(['x', null]),
      ['x', null],
      ['x', null],
    ],
    [
      'undefined written to an existing hidden position',
      'item',
      ['x', 'y'],
      false,
      (tree: Tree) => tree.at('/list').setValue(['x', undefined]),
      ['x', undefined],
      ['x', 'D'],
    ],
    [
      'push() on the hidden items',
      'item',
      ['x', 'y'],
      false,
      (tree: Tree) => tree.arrayAt('/list').push(),
      ['x', 'y', undefined],
      ['x', 'y', 'D'],
    ],
    [
      'insert(0) on the hidden items',
      'item',
      ['x', 'y'],
      false,
      (tree: Tree) => tree.arrayAt('/list').insert(0),
      [undefined, 'x', 'y'],
      ['D', 'x', 'y'],
    ],
    [
      'a longer array written over the hidden items',
      'item',
      ['x', 'y'],
      false,
      (tree: Tree) => tree.at('/list').setValue(['x', 'y', undefined]),
      ['x', 'y', undefined],
      ['x', 'y', 'D'],
    ],
    [
      'remove(0) after the visible second position was emptied',
      'item',
      ['x', 'y', 'z'],
      true,
      (tree: Tree) => tree.arrayAt('/list').remove(0),
      [null, 'z'],
      [null, 'z'],
    ],
    [
      'a load of undefined and null into hidden items',
      'item',
      undefined,
      false,
      () => {},
      ['x', undefined, null],
      ['x', 'D', null],
    ],
    [
      'a load of undefined and null into a hidden array',
      'array',
      undefined,
      false,
      () => {},
      ['x', undefined, null],
      ['x', 'D', null],
    ],
  ] as const)(
    'shows %s as a fresh load of what the positions hold',
    (_change, level, shown, emptiedFirst, change, held, output) => {
      const schema = gatedList(level);
      const tree = mountPublicTree(
        schema,
        shown ? { flag: true, list: shown } : { flag: false, list: held },
      );
      if (shown) {
        if (emptiedFirst) tree.at('/list/1').setValue(undefined);
        tree.at('/flag').setValue(false);
        change(tree);
      }
      tree.at('/flag').setValue(true);
      const fresh = mountPublicTree(schema, { flag: true, list: held });
      expect(tree.root.outputValue).toEqual({ flag: true, list: output });
      expect(fresh.root.outputValue).toEqual({ flag: true, list: output });
      expect(readSources(tree)).toEqual(output);
      expect(readSources(fresh)).toEqual(output);
    },
  );

  it('shows a position emptied before its array or enclosing object hid as the default after undefined arrived for it through the visible parent under either write option, and keeps or replaces it with the array as a Merge gives the enclosing object a plain object or undefined', () => {
    const { Merge, Overwrite } = SetValueOption;
    const writes = [
      [
        'array',
        Overwrite,
        { flag: false, list: [undefined] },
        { list: ['D'] },
        ['D'],
      ],
      [
        'array',
        Merge,
        { flag: false, list: [undefined] },
        { list: ['D'] },
        ['D'],
      ],
      [
        'branch',
        Overwrite,
        { flag: false, branch: { list: [undefined] } },
        { branch: { list: ['D'] } },
        ['D'],
      ],
      [
        'branch',
        Merge,
        { flag: false, branch: { list: [undefined] } },
        { branch: { list: ['D'] } },
        ['D'],
      ],
      [
        'branch',
        Merge,
        { flag: false, branch: {} },
        { branch: { list: [null] } },
        [null],
      ],
      [
        'branch',
        Merge,
        { flag: false, branch: undefined },
        { branch: { list: [null] } },
        [null],
      ],
    ] as const;
    const observe = ([level, option, write]: (typeof writes)[number]) => {
      const isBranch = level === 'branch';
      const listPath = isBranch ? '/branch/list' : '/list';
      const tree = mountPublicTree(
        gatedList(level),
        isBranch
          ? { flag: true, branch: { list: ['x'] } }
          : { flag: true, list: ['x'] },
      );
      tree.at(`${listPath}/0`).setValue(null);
      tree.at('/flag').setValue(false);
      tree.root.setValue(write, option);
      tree.at('/flag').setValue(true);
      return {
        write,
        option,
        output: tree.root.outputValue,
        sources: readSources(tree, listPath),
      };
    };
    expect(writes.map(observe)).toEqual(
      writes.map(([, option, write, shown, sources]) => ({
        write,
        option,
        output: { flag: true, ...shown },
        sources,
      })),
    );
  });

  it('discards an emptied item that leaves with unsetOnInactive, so its re-entry takes the default', () => {
    const tree = mountPublicTree(gatedList('item', { unsetOnInactive: true }), {
      flag: true,
      list: ['x', 'y'],
    });
    tree.at('/list/1').setValue(undefined);
    tree.at('/flag').setValue(false);
    tree.at('/flag').setValue(true);
    expect(tree.root.outputValue).toEqual({ flag: true, list: ['D', 'D'] });
  });

  it('keeps a position created by a write without automatic writes empty, before and after re-entry', () => {
    const tree = mountPublicTree(gatedList('array'), {
      flag: true,
      list: ['x'],
    });
    tree
      .at('/list')
      .setValue(['x', undefined], SetValueOption.DisableAutomaticWrites);
    expectEmptyItem(tree.at('/list/1'));
    tree.at('/flag').setValue(false);
    tree.at('/flag').setValue(true);
    expect(tree.root.outputValue).toEqual({ flag: true, list: ['x', null] });
    expectEmptyItem(tree.at('/list/1'));
  });

  it('keeps a position created by a settlement that exceeded its derive budget empty, before and after re-entry', () => {
    const tree = mountPublicTree(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '../b + 1' } },
          b: { type: 'number', controls: { derived: '../a + 1' } },
          flag: { type: 'boolean' },
          list: {
            type: 'array',
            controls: { active: '../flag === true' },
            items: { type: 'string', default: 'D' },
          },
        },
      },
      { flag: true, list: ['x'] },
    );
    expect(() =>
      tree.root.setValue({ a: 0, b: 0, flag: true, list: ['x', undefined] }),
    ).toThrow(/budget/);
    expect(readSources(tree)).toEqual(['x', undefined]);
    tree.at('/flag').setValue(false);
    tree.at('/flag').setValue(true);
    expect(readSources(tree)).toEqual(['x', undefined]);
    expect(tree.at('/list').outputValue).toEqual(['x', null]);
  });

  it.each([
    [
      'two calls',
      (tree: Tree) => {
        tree.at('/list/1').setValue(undefined);
        tree.at('/open').setValue(false);
      },
    ],
    [
      'one root write',
      (tree: Tree) =>
        tree.root.setValue({ open: false, list: ['first', undefined, 'last'] }),
    ],
    [
      'one batch',
      (tree: Tree) =>
        tree.root.batch(() => {
          tree.at('/list/1').setValue(undefined);
          tree.at('/open').setValue(false);
        }),
    ],
  ])(
    'keeps an item emptied and compacted on exit in %s as an empty position',
    (_grouping, leave) => {
      const tree = mountPublicTree(COMPACTING, {
        open: true,
        list: ['first', 'mid', 'last'],
      });
      leave(tree);
      tree.at('/open').setValue(true);
      expect(tree.root.outputValue).toEqual({
        open: true,
        list: ['first', null, 'last'],
      });
      expectEmptyItem(tree.at('/list/1'));
    },
  );
});
