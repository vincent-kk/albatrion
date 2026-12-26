import { expect, it, vi } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  isArrayNode,
  mountFieldNode,
} from '@/schema-form/core/surface';

const number = { type: 'number' } as const;
const FAILURE =
  'Active expression failed at #/properties/rows/items/properties/y/controls/active';

/** Open rows whose `y` shows while `isOpen` returns for `x`; it throws for the word "bad". */
function openRows(words: readonly string[]) {
  const isOpen = vi.fn((word: unknown) => {
    if (word === 'bad') throw new Error('bad word');
    return true;
  });
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        n: number,
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              x: { type: 'string' },
              y: {
                ...number,
                default: 1,
                controls: { active: '@.isOpen(../x)' },
              },
            },
          },
        },
      },
    },
    defaultValue: { rows: words.map((x) => ({ x })) },
    context: { isOpen },
  }) as FieldNode;
  mountFieldNode(root);
  isOpen.mockClear();
  return { root, isOpen };
}

it('hides a field whose condition throws, applies the input and tries again with the next one', () => {
  const { root, isOpen } = openRows(['good']);
  expect(() => root.find('/rows/0/x')!.setValue('bad')).toThrow(FAILURE);
  expect(root.outputValue).toEqual({ rows: [{ x: 'bad' }] });
  isOpen.mockClear();
  expect(() => root.find('/n')!.setValue(1)).toThrow(FAILURE);
  expect(isOpen.mock.calls).toEqual([['bad']]);
  expect(root.outputValue).toEqual({ n: 1, rows: [{ x: 'bad' }] });
});

it('runs a condition that threw no more once its row is gone', () => {
  const { root, isOpen } = openRows(['good', 'fine']);
  expect(() => root.find('/rows/0/x')!.setValue('bad')).toThrow(FAILURE);
  isOpen.mockClear();
  const rows = root.find('/rows')!;
  if (!isArrayNode(rows)) throw new Error('Expected a list');
  rows.remove(0);
  root.find('/n')!.setValue(1);
  expect(isOpen).not.toHaveBeenCalled();
  expect(root.outputValue).toEqual({ n: 1, rows: [{ x: 'fine', y: 1 }] });
});
