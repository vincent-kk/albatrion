import { describe, expect, it } from 'vitest';

import { mountPublicTree } from './fixtures/mountPublicTree';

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
  const arrayValue: unknown[] = [];
  Object.defineProperty(arrayValue, '0', {
    value: undefined,
    enumerable: false,
    configurable: true,
  });
  const tree = mountPublicTree(listDefault(arrayValue, { items: { type: 'string' } }));
  expect(tree.at('/list/0').source).toBeNull();
});

describe('a null item position in a literal default', () => {
  it.each([
    ['string', { type: 'string', default: 'D' }, ['x', null]],
    ['integer', { type: 'integer', default: 7 }, [1, null]],
    ['boolean', { type: 'boolean', default: false }, [true, null]],
  ])(
    'fills a rejected null %s item without a warning',
    (_kind, items, list) => {
      const tree = mountPublicTree(listDefault(list, { items }));
      expect(tree.root.outputValue).toEqual({ list: [list[0], items.default] });
      const item = tree.at('/list/1');
      expect([item.source, item.value, item.isMisfit]).toEqual([
        items.default,
        items.default,
        false,
      ]);
      expect(tree.root.runtime.misfitRecords).toEqual([]);
    },
  );

  it('fills both rejected null tuple positions from position defaults', () => {
    const tree = mountPublicTree(
      listDefault([null, null], {
        prefixItems: [
          { type: 'string', default: 'A' },
          { type: 'boolean', default: true },
        ],
      }),
    );
    expect(tree.root.outputValue).toEqual({ list: ['A', true] });
    const first = tree.at('/list/0');
    const second = tree.at('/list/1');
    expect([first.source, first.value, first.isMisfit]).toEqual([
      'A',
      'A',
      false,
    ]);
    expect([second.source, second.value, second.isMisfit]).toEqual([
      true,
      true,
      false,
    ]);
    expect(tree.root.runtime.misfitRecords).toEqual([]);
  });

  it('fills a rejected null leaf and keeps an unfilled null array position a misfit', () => {
    const tree = mountPublicTree(
      listDefault([[null, 1], null], {
        items: { type: 'array', items: { type: 'number', default: 9 } },
      }),
    );
    expect(tree.root.outputValue).toEqual({ list: [[9, 1], []] });
    const leaf = tree.at('/list/0/0');
    expect([leaf.source, leaf.value, leaf.isMisfit]).toEqual([9, 9, false]);
    expect([tree.at('/list/1').value, tree.at('/list/1').isMisfit]).toEqual([
      [],
      true,
    ]);
    expect(
      tree.root.runtime.misfitRecords?.map((record) => record.path),
    ).toEqual(['/list/1']);
  });
});
