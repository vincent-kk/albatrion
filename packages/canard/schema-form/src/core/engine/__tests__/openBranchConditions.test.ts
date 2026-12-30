import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import { blueprint } from '../processes/compile';

/** An open branch asks one condition for all its children, and asks no authored condition earlier or oftener for it. */

const number = { type: 'number' };
const none = { type: 'null' };
const when = (active: string, piece: object) => ({
  controls: { active },
  ...piece,
});
const THROWS = '(/missing).deep.er === 1';
const createSchema = (branch: object, x: object = { x: number }) => ({
  type: 'object',
  properties: {
    a: number,
    b: number,
    p: {
      type: ['object', 'null'],
      anyOf: [{ type: 'object', properties: x }, branch],
    },
  },
});
/** Set the flags one by one and list the failed conditions of each input. */
const listFailures = (
  jsonSchema: object,
  defaultValue: object,
  flags: [string, number][],
) => {
  const failed: string[] = [];
  const root = buildFieldNodeTree({
    jsonSchema,
    defaultValue,
    errorReporter: {
      hasConsumer: () => true,
      report: ({ code, schemaPath }: { code: string; schemaPath: string }) =>
        code.endsWith('EXPRESSION_THREW') && failed.push(schemaPath),
    },
  } as unknown as Parameters<
    typeof buildFieldNodeTree
  >[0]) as unknown as FieldNode;
  mountFieldNode(root);
  return flags.map(([name, value]) => {
    failed.length = 0;
    try {
      root.find(name)!.setValue(value);
    } catch {
      // The input reports the condition and throws it as well.
    }
    return [...failed];
  });
};

it.each([1, 4, 10])(
  'declares a child of a branch once, with %i pieces of two conditions that can bar it',
  (count) => {
    const pieces = Array.from({ length: count }, (_, at) =>
      when(`/a === ${at}`, { allOf: [when(`/b === ${at}`, none)] }),
    );
    const schema = createSchema({ properties: { z: number }, allOf: pieces });
    const { root } = blueprint(schema as Parameters<typeof blueprint>[0]);
    const { node } = root.childEntries.find(({ name }) => name === 'p')!;
    const child = node.childEntries.find(({ name }) => name === 'z')!;
    expect(child.declarations).toHaveLength(1);
    expect(child.declarations[0].gates).toHaveLength(1);
  },
);

it('asks a condition of a piece only while those before it hold, and once', () => {
  const branch = {
    properties: { z: number },
    allOf: [
      when('/a === 1', {
        allOf: [when(THROWS, { allOf: [when('/b === 1', none)] })],
      }),
    ],
  };
  const inner = '#/properties/p/anyOf/1/allOf/0/allOf/0/controls/active';
  expect(
    listFailures(createSchema(branch), { a: 0, b: 0, p: { x: 1 } }, [
      ['/b', 1],
      ['/a', 1],
      ['/a', 0],
    ]),
  ).toEqual([[], [inner], []]);
});

it('asks a condition of a child only while its piece applies and the branch takes an object', () => {
  const field = {
    type: 'object',
    allOf: [when(THROWS, { properties: { r: number } })],
  };
  const branch = {
    allOf: [
      when('/a === 1', { properties: { z: field } }),
      when('/b === 1', none),
    ],
  };
  const schema = createSchema(branch, {
    z: { type: 'object', properties: { q: number } },
  });
  const inner =
    '#/properties/p/anyOf/1/allOf/0/properties/z/allOf/0/controls/active';
  // The other branch keeps the field, so its conditions could run while this branch does not take part.
  expect(
    listFailures(schema, { a: 0, b: 0, p: { z: { q: 1 } } }, [
      ['/b', 1],
      ['/a', 1],
      ['/b', 0],
      ['/a', 0],
    ]),
  ).toEqual([[], [], [inner], []]);
});

it('asks a condition of a branch only while the branch applies', () => {
  const { properties } = createSchema({
    properties: { z: number },
    allOf: [when(THROWS, none)],
  });
  const schema = {
    type: 'object',
    properties: { a: number, b: number, p: { type: 'object' } },
    allOf: [when('/a === 1', { properties: { p: properties.p } })],
  };
  const inner = '#/allOf/0/properties/p/anyOf/1/allOf/0/controls/active';
  expect(
    listFailures(schema, { a: 0, b: 0, p: { z: 1 } }, [
      ['/b', 1],
      ['/a', 1],
      ['/a', 0],
    ]),
  ).toEqual([[], [inner], []]);
});

it('tells branches apart whose first piece is the same definition', () => {
  const pieces = (...names: string[]) =>
    names.map((name) => ({ $ref: `#/$defs/${name}` }));
  const host = (...allOf: object[]) => ({
    type: ['object', 'null'],
    anyOf: [{ type: 'object', properties: { x: number } }, { allOf }],
  });
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        b: number,
        p: host(...pieces('Z', 'A')),
        q: host(...pieces('Z', 'A', 'B')),
        r: {
          type: ['object', 'null'],
          anyOf: [
            {
              properties: { y: { ...number, default: 1 } },
              allOf: pieces('A'),
            },
            {
              properties: { z: { ...number, default: 2 } },
              allOf: pieces('A', 'B'),
            },
          ],
        },
      },
      $defs: {
        Z: { properties: { z: { ...number, default: 2 } } },
        A: when('/a === 1', none),
        B: when('/b === 1', none),
      },
    },
    defaultValue: { a: 0, b: 0, p: { x: 1 }, q: { x: 1 }, r: {} },
  } as unknown as Parameters<
    typeof buildFieldNodeTree
  >[0]) as unknown as FieldNode;
  mountFieldNode(root);
  const read = () => root.outputValue as Record<string, object>;
  const { p, q, r } = read();
  expect([p, q, r]).toEqual([
    { x: 1, z: 2 },
    { x: 1, z: 2 },
    { y: 1, z: 2 },
  ]);
  root.find('/b')!.setValue(1);
  expect(read()).toMatchObject({ p: { x: 1, z: 2 }, r: { y: 1 } });
  expect(read().q).toEqual({ x: 1 });
  expect(read().r).toEqual({ y: 1 });
});

it('asks a condition of a row only while the branch that gives the row takes a list', () => {
  const list = (name: string, active: string) => ({
    items: {
      type: 'object',
      properties: { [name]: { ...number, controls: { active } } },
    },
  });
  const schema = {
    type: 'object',
    properties: {
      a: number,
      b: number,
      p: {
        type: ['array', 'null'],
        anyOf: [
          { ...list('x', THROWS), allOf: [when('/a !== 1', none)] },
          list('y', '/b === 1'),
        ],
      },
    },
  };
  const inner = '#/properties/p/anyOf/0/items/properties/x/controls/active';
  // The other branch keeps the row, so its conditions could run while this branch does not take part.
  expect(
    listFailures(schema, { a: 0, b: 0, p: [{ x: 1 }] }, [
      ['/b', 1],
      ['/a', 1],
      ['/a', 0],
    ]),
  ).toEqual([[], [inner], []]);
});

it('gives back what was loaded into a closed field, whatever could bar its branches once it is open', () => {
  const inside = { properties: { x: { ...number, default: 7 } } };
  const barred = (active: string) => ({ ...inside, allOf: [when(active, none)] });
  const read = (anyOf: object[], ...later: number[]) => {
    const p = { type: ['object', 'null'], controls: { active: '/b === 1' }, anyOf };
    const root = buildFieldNodeTree({
      jsonSchema: { type: 'object', properties: { a: number, b: number, p } },
      defaultValue: { a: 0, b: 0, p: { x: 3 } },
    } as unknown as Parameters<
      typeof buildFieldNodeTree
    >[0]) as unknown as FieldNode;
    mountFieldNode(root);
    root.find('/b')!.setValue(1);
    for (const a of later) root.find('/a')!.setValue(a);
    return root.value;
  };
  const opened = { a: 0, b: 1, p: { x: 3 } };
  expect(read([barred('/b === 2')])).toEqual(opened);
  expect(read([barred('/a === 1'), barred('/a !== 1')])).toEqual(opened);
  // Barred while it opens, the field gives the loaded value once nothing bars it.
  expect(read([barred('/a === 0')])).toEqual({ a: 0, b: 1 });
  expect(read([barred('/a === 0')], 1)).toEqual({ a: 1, b: 1, p: { x: 3 } });
});
