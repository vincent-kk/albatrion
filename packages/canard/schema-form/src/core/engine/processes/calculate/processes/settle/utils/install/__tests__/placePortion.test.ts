import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' };
const names = { properties: { x: number } };

type List = {
  insert(at: number, row: unknown): unknown;
  remove(at: number): unknown;
};

/** Declare `p`, and with a condition only while it holds. */
const piece = (p: object, active?: string) => ({
  properties: { p },
  ...(active && { controls: { active } }),
});

/** Open a list whose first places have the pieces, and any further row none. */
const open = (places: object[][], defaultValue: object, w: object = number) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        w,
        rows: {
          type: 'array',
          prefixItems: places.map((pieces) => ({
            type: 'object',
            properties: { b: number },
            allOf: pieces,
          })),
          items: { type: 'object', properties: { b: number } },
        },
      },
    } as unknown as AuthoredSchema,
    defaultValue,
  }) as FieldNode;
  const list = root.find('/rows') as unknown as List;
  return {
    root,
    list,
    read: () => (root.outputValue as { rows: unknown[] }).rows,
  };
};

it('does not show what a field had as a key of the object in the next place', () => {
  const { list, read } = open(
    [[piece({ type: 'object', ...names })], [piece({ items: number })]],
    {
      rows: [{ p: { x: 7, k: 6 } }],
    },
  );
  list.insert(0, {});
  expect(read()).toEqual([{}, { p: { k: 6 } }]);
  list.remove(0);
  expect(read()).toEqual([{ p: { x: 7, k: 6 } }]);
});

it('shows an object that a handler wrote as a whole again when its row is back', () => {
  const inject = (value: unknown) =>
    value === 1 ? { '/rows/0/p/x': 9 } : undefined;
  const { root, list, read } = open(
    [[piece({ items: number }), piece(names, '/rows/0/b !== 1')]],
    { rows: [{ p: { x: 7 }, b: 1 }] },
    { ...number, controls: { inject } },
  );
  root.find('/w')!.setValue(1 as never);
  expect(read()).toEqual([{ p: { x: 9 }, b: 1 }]);
  list.insert(0, { b: 1, p: null });
  list.remove(0);
  expect(read()).toEqual([{ p: { x: 9 }, b: 1 }]);
});

it('keeps the second value of a hidden list while its row is away', () => {
  const { root, list, read } = open(
    [
      [piece(names)],
      [
        piece({ ...names, controls: { active: '/a !== 1' } }),
        piece({ prefixItems: [number] }, '/a === 1'),
      ],
    ],
    { a: 0, rows: [{ p: 5 }, { p: [3, 4] }] },
  );
  const opened = read();
  root.find('/a')!.setValue(1 as never);
  list.insert(0, { p: [3] });
  list.remove(0);
  root.find('/a')!.setValue(0 as never);
  expect(read()).toEqual(opened);
});
