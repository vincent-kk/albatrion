import { expect, it } from 'vitest';

import { getItemEntries } from '../../../blueprint';
import type { FieldSource } from '../../types/sourceState';
import { readSelectedSourceValue } from '../utils/source/readSelectedSourceValue';
import { makeSolveInput } from './makeSolveInput';

it('rebinds an enclosing split array once its recursive object layout materializes', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      properties: { tree: { $ref: '#/$defs/node' } },
      $defs: {
        node: {
          type: 'object',
          properties: {
            leaf: { type: 'number' },
            children: {
              type: 'array',
              controls: { active: '/show' },
              items: { $ref: '#/$defs/node' },
            },
          },
        },
      },
    },
    {},
  );
  const tree = input.blueprint.root.childEntries.find(
    ({ name }) => name === 'tree',
  )?.node;
  const array = tree?.childEntries.find(
    ({ name }) => name === 'children',
  )?.node;
  const leaf = tree?.childEntries.find(({ name }) => name === 'leaf')?.node;
  if (!array || !leaf)
    throw new Error('Expected a recursive array and a number');
  const item = getItemEntries(array, 0)[0]?.node;
  if (!item?.materializeChildren)
    throw new Error('Expected a deferred recursive item');
  expect(item.childEntries).toHaveLength(0);

  const path = ['tree', 'children'];
  const slot = 'children';
  const itemSlot = input.resolveSourceSlot([...path, 0], item.id, slot);
  const leafSlot = input.resolveSourceSlot(
    [...path, 0, 'leaf'],
    leaf.id,
    itemSlot,
  );
  const source: FieldSource = {
    slot,
    path,
    template: array.id,
    storage: 'split',
    rawContainer: 'array',
    array: { length: 1, rawExtras: [] },
    value: undefined,
  };
  const sources = new Map<string, FieldSource>([
    [slot, source],
    [
      itemSlot,
      {
        slot: itemSlot,
        parentSlot: slot,
        path: [...path, 0],
        template: item.id,
        storage: 'split',
        rawContainer: 'object',
        object: {},
        value: undefined,
      },
    ],
    [
      leafSlot,
      {
        slot: leafSlot,
        parentSlot: itemSlot,
        path: [...path, 0, 'leaf'],
        template: leaf.id,
        storage: 'whole',
        value: 4,
      },
    ],
  ]);
  const fixedInput = { ...input, sources };
  const layout = new Map();
  const read = () =>
    readSelectedSourceValue(
      fixedInput,
      source,
      ['array'],
      false,
      [array],
      layout,
    );

  expect(read()).toEqual([{}]);
  item.materializeChildren();
  expect(item.childEntries.map(({ name }) => name)).toContain('leaf');
  expect(read()).toEqual([{ leaf: 4 }]);
});
