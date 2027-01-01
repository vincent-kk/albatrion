import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** Refer to a definition. */
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
const declare = (properties: object) => ({ type: 'object', properties });
const list = (items: object) => ({ type: 'array', items });

/** Get the definitions and fields of a form in which every number has the handler given. */
type BuildForm = (number: object) => {
  $defs: object;
  properties: object;
  allOf?: object[];
};

/** Open a form and list the values its handlers saw, in the order they were asked. */
function listCalls(build: BuildForm, value: object): unknown[] {
  const calls: unknown[] = [];
  const inject = (seen: unknown) => void calls.push(seen);
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      ...build({ type: 'number', controls: { inject } }),
    } as AuthoredSchema,
    defaultValue: value as never,
  });
  return calls;
}

/** One definition that holds a number. */
const holdNumber = (number: object) => ({ D: declare({ s: number }) });

// The rank of the declaration comes first, so the rows of one list are asked declaration by declaration.
it.each<[string, BuildForm, object, number[]]>([
  [
    'around another field',
    (number) => ({
      $defs: holdNumber(number),
      properties: {
        a: refer('D'),
        m: number,
        b: refer('D'),
        n: number,
        c: refer('D'),
      },
    }),
    { a: { s: 1 }, m: 2, b: { s: 3 }, n: 4, c: { s: 5 } },
    [1, 2, 3, 4, 5],
  ],
  [
    'as a number of its own',
    (number) => ({
      $defs: { N: number },
      properties: { a: refer('N'), m: number, b: refer('N') },
    }),
    { a: 1, m: 2, b: 3 },
    [1, 2, 3],
  ],
  [
    'as the rows of two lists',
    (number) => ({
      $defs: holdNumber(number),
      properties: { a: list(refer('D')), m: number, b: list(refer('D')) },
    }),
    { a: [{ s: 1 }, { s: 2 }], m: 3, b: [{ s: 4 }, { s: 5 }] },
    [1, 2, 3, 4, 5],
  ],
  [
    'inside a definition that rows and a field share',
    (number) => ({
      $defs: {
        ...holdNumber(number),
        R: declare({ a: refer('D'), m: number, b: refer('D') }),
      },
      properties: { rows: list(refer('R')), n: number, q: refer('R') },
    }),
    {
      rows: [
        { a: { s: 1 }, m: 3, b: { s: 5 } },
        { a: { s: 2 }, m: 4, b: { s: 6 } },
      ],
      n: 7,
      q: { a: { s: 8 }, m: 9, b: { s: 10 } },
    },
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  ],
  [
    'in fragments',
    (number) => ({
      $defs: holdNumber(number),
      properties: { a: refer('D') },
      allOf: [
        { properties: { m: number } },
        { properties: { b: refer('D') } },
        { properties: { n: number } },
      ],
    }),
    { a: { s: 1 }, m: 2, b: { s: 3 }, n: 4 },
    [1, 2, 3, 4],
  ],
])(
  'asks the handlers of a definition used %s in the order of its places',
  (_, build, value, expected) => {
    expect(listCalls(build, value)).toEqual(expected);
  },
);

const NULLABLE = { type: ['object', 'null'] };
const ROWS = { s: 1, k: [{ s: 2, k: [{ s: 3 }] }, { s: 4 }] };
const LEVELS = { s: 1, k: { s: 2, k: { s: 3, k: null } } };

// The rank grows with the level, so whether the outer or the inner level comes first depends on the order of its fields.
it.each([
  [
    'a list after the number',
    ['s', 'k'],
    list(refer('N')),
    {},
    ROWS,
    [1, 2, 4, 3],
  ],
  [
    'a list before the number',
    ['k', 's'],
    list(refer('N')),
    {},
    ROWS,
    [3, 2, 4, 1],
  ],
  [
    'an object after the number',
    ['s', 'k'],
    refer('N'),
    NULLABLE,
    LEVELS,
    [1, 2, 3],
  ],
  [
    'an object before the number',
    ['k', 's'],
    refer('N'),
    NULLABLE,
    LEVELS,
    [3, 2, 1],
  ],
])(
  'asks the levels of a definition that recurs through %s by their own ranks',
  (_, names, next, type, value, expected) => {
    const build =
      (order: string[]): BuildForm =>
      (number) => {
        const fields: Record<string, object> = { s: number, k: next };
        const places: Record<string, object> = { p: refer('N'), m: number };
        return {
          $defs: {
            N: {
              ...declare(
                Object.fromEntries(names.map((name) => [name, fields[name]])),
              ),
              ...type,
            },
          },
          properties: Object.fromEntries(
            order.map((name) => [name, places[name]]),
          ),
        };
      };
    expect(listCalls(build(['p', 'm']), { p: value, m: 9 })).toEqual([
      ...expected,
      9,
    ]);
    expect(listCalls(build(['m', 'p']), { p: value, m: 9 })).toEqual([
      9,
      ...expected,
    ]);
  },
);

it('gives a row its rank again when it moves between the positions and the rest of a recursive list', () => {
  const calls: unknown[] = [];
  const number = {
    type: 'number',
    controls: { inject: (seen: unknown) => void calls.push(seen) },
  };
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: {
        N: declare({
          k: {
            type: 'array',
            prefixItems: [refer('N'), refer('N')],
            items: refer('N'),
          },
          s: number,
        }),
      },
      properties: { p: refer('N') },
    } as AuthoredSchema,
    defaultValue: { p: { k: [{ s: 1 }, { s: 2 }, { s: 3 }], s: 4 } } as never,
  });
  // The rest stands at the rank of the first position, and the position in the list decides between the two.
  expect(calls).toEqual([1, 3, 2, 4]);
  calls.length = 0;
  root.find('/p')!.setValue({
    k: [{ s: 11 }, { s: 12 }, { s: 13 }, { s: 14 }],
    s: 15,
  } as never);
  expect(calls).toEqual([11, 13, 14, 12, 15]);
});

/** Two definitions that give one name a handler each, and may recur. */
const defineRivals = (calls: string[], next?: (name: string) => object) =>
  Object.fromEntries(
    ['D', 'E'].map((name) => [
      name,
      declare({
        g: { type: 'number' },
        x: {
          type: 'number',
          controls: { inject: () => void calls.push(name) },
        },
        ...(next && { n: next(name) }),
      }),
    ]),
  );
const recur = (name: string) => ({
  ...refer(name),
  controls: { active: '../g === 1' },
});
const LEVEL = { g: 1, n: { g: 0 } };

// One piece stands before the other and after it, under a condition each time: the last place that applies decides.
it.each<
  [string, (field: object) => object, typeof recur | undefined, object, number]
>([
  ['a recursive field', (field) => field, recur, LEVEL, 2],
  ['recursive rows', list, recur, [LEVEL, LEVEL], 4],
  ['rows', list, undefined, [{ g: 1 }], 1],
])(
  'runs the handler of the declaration that comes last at the place of %s',
  (_, wrap, next, value, count) => {
    const calls: string[] = [];
    const bring = (name: string, active?: string) => ({
      ...refer('Piece' + name),
      ...(active && { controls: { active } }),
    });
    const hold = (name: string) => declare({ p: wrap(refer(name)) });
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        $defs: {
          ...defineRivals(calls, next),
          PieceD: hold('D'),
          PieceE: hold('E'),
        },
        properties: { a: { type: 'number' }, b: { type: 'number' } },
        allOf: [bring('D', './a === 1'), bring('E'), bring('D', './b === 1')],
      } as AuthoredSchema,
      defaultValue: { a: 1, b: 0, p: value } as never,
    });
    const all = (name: string) => Array.from({ length: count }, () => name);
    expect(calls).toEqual(all('E'));
    calls.length = 0;
    root.find('/b')!.setValue(1 as never);
    expect(calls).toEqual(all('D'));
    calls.length = 0;
    root.find('/a')!.setValue(0 as never);
    expect(calls).toEqual([]);
    root.find('/b')!.setValue(0 as never);
    expect(calls).toEqual(all('E'));
  },
);
