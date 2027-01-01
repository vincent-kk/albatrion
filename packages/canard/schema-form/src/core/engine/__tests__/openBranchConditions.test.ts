import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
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

it('takes the tag of a branch away with its other children', () => {
  const branch = {
    properties: { z: number },
    controls: { discriminator: 'kind' },
    oneOf: [1, 2].map((tag) => ({ properties: { kind: { const: tag } } })),
    allOf: [when('/a === 1', none)],
  };
  const root = buildFieldNodeTree({
    jsonSchema: createSchema(branch),
    defaultValue: { a: 0, p: { kind: 1 } },
  } as unknown as Parameters<
    typeof buildFieldNodeTree
  >[0]) as unknown as FieldNode;
  mountFieldNode(root);
  const listNames = () => root.find('/p')!.children!.map(({ name }) => name);
  expect(listNames()).toEqual(['x', 'z', 'kind']);
  root.find('/a')!.setValue(1);
  expect(listNames()).toEqual(['x']);
  root.find('/a')!.setValue(0);
  expect(root.outputValue).toEqual({ a: 0, p: { kind: 1 } });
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

/** Holds while `a` is 1 and throws while it is 2. */
const FAILS = '/a === 2 ? (/missing).deep.er : /a === 1';
/** What an open branch can hold beside its children, which bars them while `a` or `p.x` is 1. */
const BARRING: Record<string, object> = {
  'an `active`': { allOf: [when(FAILS, none)] },
  'the `active` of a definition': { allOf: [{ $ref: '#/$defs/off' }] },
  'an `active` inside a piece that applies': {
    allOf: [when('/a > 0', { allOf: [when(FAILS, none)] })],
  },
  'an `active` around a piece that applies': {
    allOf: [when(FAILS, { allOf: [when('/a > 0', none)] })],
  },
  'an `active` in all branches of a choice': {
    oneOf: [{ allOf: [when(FAILS, none)] }, none],
  },
  'an `if` with a `then`': { if: { const: 1 }, then: none },
  'an `if` with an `else`': { if: { const: 0 }, else: none },
  'an `if` with both': { if: { const: 1 }, then: none, else: none },
};
/** The places of `p`, each with the way to it. */
const HOLDERS: Record<string, readonly [(p: object) => object, unknown, string]> = {
  'a field': [(p) => ({ p }), { p: { x: 0 } }, '/p'],
  'a row': [
    (p) => ({ r: { type: 'array', items: p } }),
    { r: [{ x: 0 }] },
    '/r/0',
  ],
  'a recursive field': [
    ({ properties, ...p }: { properties?: object }) => ({
      p: { ...p, properties: { ...properties, p: { $ref: '#/properties/p' } } },
    }),
    { p: { x: 0, p: { x: 0, p: null } } },
    '/p/p',
  ],
};

it.each(
  Object.keys(HOLDERS).flatMap((holder) =>
    Object.keys(BARRING).map((name) => [name, holder] as const),
  ),
)('gives the children of a branch while %s in it throws, in %s', (name, at) => {
  const [declare, given, path] = HOLDERS[at];
  const open = (barring: object) => {
    const p = {
      type: ['object', 'null'],
      properties: { x: number },
      anyOf: [
        { properties: { z: { ...number, default: 7 } }, ...barring },
        { type: ['object', 'null'] },
      ],
    };
    const root = buildFieldNodeTree({
      jsonSchema: {
        type: 'object',
        properties: { a: number, ...declare(p) },
        $defs: { off: when(FAILS, none) },
      },
      defaultValue: { a: 0, ...(given as object) },
      validator: {
        ...createTestValidator(),
        compileGuard:
          (_: unknown, pointer: string) =>
          (value: { x: number } | null) => {
            if (value?.x === 2) throw new Error(pointer);
            return value?.x === 1;
          },
      },
    } as unknown as Parameters<
      typeof buildFieldNodeTree
    >[0]) as unknown as FieldNode;
    mountFieldNode(root);
    return (value: number) => {
      let isThrown = false;
      for (const each of ['/a', `${path}/x`])
        try {
          // The first input can report what threw before it.
          isThrown = false;
          root.find(each)!.setValue(value);
        } catch {
          isThrown = true;
        }
      const { children, value: shown } = root.find(path)!;
      return { isThrown, names: children!.map(({ name }) => name), shown };
    };
  };
  // A piece whose condition throws does not apply, so the branch is as if the piece were not written.
  const [written, leftOut] = [open(BARRING[name]), open({})];
  const barred: number[] = [];
  for (const value of [2, 1, 2, 0, 2]) {
    const { isThrown, ...found } = written(value);
    const { isThrown: _, ...expected } = leftOut(value);
    expect(isThrown, String(value)).toBe(value === 2);
    if (value === 2) expect(found).toEqual(expected);
    if (!found.names.includes('z')) barred.push(value);
  }
  expect(barred).toHaveLength(name.endsWith('both') ? 2 : 1);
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
