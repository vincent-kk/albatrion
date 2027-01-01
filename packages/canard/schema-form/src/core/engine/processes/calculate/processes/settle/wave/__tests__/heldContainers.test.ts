import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

/**
 * An address `c` of three types: one that divides a container into fields, one that cannot read it, and one that reads it
 * whole. What the address holds itself belongs to all of them, and what a hidden field keeps belongs to that field.
 */
const number = { type: 'number' };
const FIELDS = 0;
const OTHER = 1;
const WHOLE = 2;
const list = {
  [FIELDS]: {
    type: 'array',
    items: { type: 'object', properties: { a: number } },
  },
  [WHOLE]: { type: 'array' },
};
const object = {
  [FIELDS]: { type: 'object', properties: { a: number } },
  [WHOLE]: { type: 'object' },
};

/**
 * Open a form whose field `on` picks the type of `c`.
 * @param types - The type that divides the container and the one that reads it whole.
 * @param other - The type that cannot read it.
 * @param initial - The data.
 * @param inject - What the handler of `go` returns.
 */
function open(
  types: typeof list | typeof object,
  other: object,
  initial: object,
  inject: (value: unknown) => unknown,
): FieldNode {
  const pick = (type: number, c: object) => ({
    controls: { active: `/on === ${type}` },
    properties: { c },
  });
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: { on: number, go: { ...number, controls: { inject } } },
      allOf: [
        pick(FIELDS, types[FIELDS]),
        pick(OTHER, other),
        pick(WHOLE, types[WHOLE]),
      ],
    } as any,
    defaultValue: initial,
  }) as unknown as FieldNode;
  mountFieldNode(root);
  return root;
}
const write = (entries: object) => (value: unknown) =>
  value === 1 ? entries : undefined;
const read = (root: FieldNode) => [
  root.find('/c')!.source,
  (root.outputValue as { c?: unknown }).c,
];

/** Every output is the answer of the Lean model. */
it('leaves the list that a number holds, because no name leads into a number', () => {
  const initial = { on: FIELDS, c: [{ a: 1, k: 2 }] };
  const root = open(list, number, initial, write({ '/c/0/m': 5 }));
  root.find('/c/0/a')!.setValue(7);
  root.find('/on')!.setValue(OTHER);
  // The list has nothing itself at the row, so its source shows what the hidden field keeps.
  expect(read(root)).toEqual([[{ k: 2, a: 7 }], undefined]);
  expect(() => root.find('/go')!.setValue(1)).toThrow(/target missing/);
  expect(read(root)).toEqual([[{ k: 2, a: 7 }], undefined]);
  root.find('/on')!.setValue(WHOLE);
  expect(root.outputValue).toEqual({ on: WHOLE, go: 1, c: [undefined] });
  root.find('/on')!.setValue(FIELDS);
  expect(root.outputValue).toEqual({ on: FIELDS, go: 1, c: [{ a: 7, k: 2 }] });
});

it('gives an object in the place of the list that an object holds', () => {
  const other = { type: 'object', properties: { z: number } };
  const initial = { on: OTHER, c: [{ a: 1, k: 2 }] };
  const root = open(list, other, initial, write({ '/c/0/m': 5 }));
  root.find('/go')!.setValue(1);
  expect(read(root)).toEqual([{ 0: { m: 5 } }, { 0: { m: 5 } }]);
  root.find('/on')!.setValue(FIELDS);
  expect(root.outputValue).toEqual({ on: FIELDS, go: 1 });
});

it('writes into the object that is read whole and leaves the hidden field its value', () => {
  const initial = { on: FIELDS, c: { a: 1, k: 2 } };
  const root = open(object, number, initial, write({ '/c/a': 5 }));
  root.find('/on')!.setValue(WHOLE);
  expect(read(root)).toEqual([{ k: 2 }, { k: 2 }]);
  root.find('/go')!.setValue(1);
  expect(read(root)).toEqual([
    { a: 5, k: 2 },
    { a: 5, k: 2 },
  ]);
  root.find('/on')!.setValue(FIELDS);
  expect(root.outputValue).toEqual({ on: FIELDS, go: 1, c: { a: 1, k: 2 } });
});

it('keeps an object of a class that lies beside the write', () => {
  const date = new Date(0);
  const initial = { on: WHOLE, c: [{ date }, date] };
  const root = open(list, number, initial, write({ '/c/0/k': 5 }));
  root.find('/go')!.setValue(1);
  const source = root.find('/c')!.source as [{ date: Date; k: number }, Date];
  expect(source).toEqual([{ date, k: 5 }, date]);
  expect(source[0].date).toBeInstanceOf(Date);
  expect(source[1]).toBeInstanceOf(Date);
});

it('takes back what an input that never settles wrote inside', () => {
  const initial = { on: WHOLE, c: [{ a: 1 }] };
  // Each write moves the field the handler hears, so the waves never end.
  const root = open(list, number, initial, (value) =>
    value ? { '/c/0/a': value, '/go': Number(value) + 1 } : undefined,
  );
  expect(() => root.find('/go')!.setValue(1)).toThrow();
  expect(read(root)).toEqual([[{ a: 1 }], [{ a: 1 }]]);
});
