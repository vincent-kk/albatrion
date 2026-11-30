import { describe, expect, it } from 'vitest';

import { expectEmptyItem } from '../../__tests__/fixtures/expectEmptyItem';
import { mountPublicTree } from '../../__tests__/fixtures/mountPublicTree';

/**
 * Wrap item declarations in a `list` array property whose literal default is `list`.
 * @param list - Array default holding the null under test
 * @param declaration - `items` or `prefixItems` declaration of the array
 * @returns An object schema with that single array property
 */
const listDefault = (
  list: unknown[],
  declaration: Readonly<Record<string, unknown>>,
) => ({
  type: 'object',
  properties: { list: { type: 'array', default: list, ...declaration } },
});

// filid:contract settle-static-first-load-empty-item-null
it.each([
  [
    'without an item default',
    { type: 'string' },
    [null, 'x'],
    [null, undefined],
  ],
  [
    'with an item default',
    { type: 'string', default: 'D' },
    ['D', 'x'],
    ['D', 'D'],
  ],
])(
  'loads a literal default with an array hole %s as it loads the filled literal',
  (_default, items, filled, hole) => {
    const literal = mountPublicTree(listDefault(filled, { items }));
    const holed: unknown[] = [];
    holed[1] = 'x';
    const tree = mountPublicTree(listDefault(holed, { items }));
    expect(tree.root.outputValue).toEqual(literal.root.outputValue);
    for (const loaded of [tree, literal])
      expect([loaded.at('/list/0').source, loaded.at('/list/0').value]).toEqual(
        hole,
      );
    expect(tree.root.runtime.misfitRecords).toEqual([]);
  },
);

it('loads an array hole of a literal default with an extra own property as null', () => {
  const holed: unknown[] = [];
  holed[1] = 'x';
  const tree = mountPublicTree(
    listDefault(Object.assign(holed, { extra: 1 }), {
      items: { type: 'string' },
    }),
  );
  expect(tree.at('/list/0').source).toBeNull();
});

it('loads a non-enumerable index of a literal array default as null', () => {
  const arr: unknown[] = [];
  Object.defineProperty(arr, '0', {
    value: undefined,
    enumerable: false,
    configurable: true,
  });
  const tree = mountPublicTree(listDefault(arr, { items: { type: 'string' } }));
  expect(tree.at('/list/0').source).toBeNull();
});

describe('a null item position in a literal default', () => {
  it.each([
    ['string', { type: 'string', default: 'D' }, ['x', null]],
    ['integer', { type: 'integer', default: 7 }, [1, null]],
    ['boolean', { type: 'boolean', default: false }, [true, null]],
  ])(
    'reads a null %s item as an empty item without its default or a warning',
    (_kind, items, list) => {
      const tree = mountPublicTree(listDefault(list, { items }));
      expect(tree.root.outputValue).toEqual({ list });
      expectEmptyItem(tree.at('/list/1'));
      expect(tree.root.runtime.misfitRecords).toEqual([]);
    },
  );

  it('reads both null tuple positions as empty items without their position defaults', () => {
    const tree = mountPublicTree(
      listDefault([null, null], {
        prefixItems: [
          { type: 'string', default: 'A' },
          { type: 'boolean', default: true },
        ],
      }),
    );
    expect(tree.root.outputValue).toEqual({ list: [null, null] });
    expectEmptyItem(tree.at('/list/0'));
    expectEmptyItem(tree.at('/list/1'));
    expect(tree.root.runtime.misfitRecords).toEqual([]);
  });

  it('empties a null leaf inside a nested array but keeps a null array position a misfit', () => {
    const tree = mountPublicTree(
      listDefault([[null, 1], null], {
        items: { type: 'array', items: { type: 'number', default: 9 } },
      }),
    );
    expect(tree.root.outputValue).toEqual({ list: [[null, 1], null] });
    expectEmptyItem(tree.at('/list/0/0'));
    expect([tree.at('/list/1').value, tree.at('/list/1').isMisfit]).toEqual([
      null,
      true,
    ]);
    expect(
      tree.root.runtime.misfitRecords?.map((record) => record.path),
    ).toEqual(['/list/1']);
  });
});
