import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const number = { type: 'number' };
const link = (name: string) => ({ $ref: '#/$defs/' + name });
const when = (active: string, schema: object = {}) => ({
  ...schema,
  controls: { active },
});
const nullable = (properties: object) => ({
  type: ['object', 'null'],
  properties,
});
const list = (item: object) => ({ type: 'array', items: item });

/** Compile a form and list its graphs, the root first. */
function compileTemplates(properties: object, $defs: object, more = {}) {
  const compiled = compileGraph(
    buildGraphInput(
      blueprint({
        type: 'object',
        properties: { a: number, b: number, ...properties },
        ...more,
        $defs,
      } as AuthoredSchema),
    ),
  );
  if (typeof compiled === 'string') throw new Error(compiled);
  return [...compiled.facts.keys()];
}

/** Build k entries of an object from their index. */
const times = (count: number, entry: (index: number) => [string, object]) =>
  Object.fromEntries(Array.from({ length: count }, (_, index) => entry(index)));

const ring = { N: nullable({ v: number, next: link('N') }) };

it.each([2, 4, 8])(
  'shares one region among %i uses under different conditions',
  (uses) => {
    const properties = times(uses, (index) => [
      'p' + index,
      when(`../a === ${index}`, link('N')),
    ]);
    // The root, and one region for all uses and all levels.
    expect(compileTemplates(properties, ring)).toHaveLength(2);
  },
);

it.each([2, 4, 8])(
  'compiles no more templates than places for %i lists with a condition each',
  (lists) => {
    const conditional = times(lists, (index) => [
      'l' + index,
      when(`../v === ${index}`, list(link('N'))),
    ]);
    const templates = compileTemplates(
      { top: link('N') },
      { N: nullable({ v: number, ...conditional }) },
    );
    expect(templates).toHaveLength(lists + 1);
  },
);

it.each([2, 4, 8])(
  'compiles a tuple of %i positions of one definition without their permutations',
  (positions) => {
    const tuple = {
      type: 'array',
      prefixItems: Array.from({ length: positions }, () => link('N')),
    };
    const templates = compileTemplates(
      { top: link('N') },
      { N: nullable({ v: number, next: when('../v === 1', tuple) }) },
    );
    expect(templates.length).toBeLessThanOrEqual(2 * positions + 2);
  },
);

it('holds one answer for the conditions around a template however many fields below read it', () => {
  const fields = times(6, (index) => ['f' + index, number]);
  const templates = compileTemplates(
    {},
    { N: nullable({ ...fields, next: link('N') }) },
    {
      allOf: ['./a === 1', './b === 1'].map((active) =>
        when(active, { properties: { top: link('N') } }),
      ),
    },
  );
  const below = templates.filter(({ answers }) => answers);
  expect(below.map(({ answers }) => answers!.size)).toEqual([1]);
});

/** Two definitions at one object, the first one from two places around the second. */
const around = (first: string, last: string) => ({
  type: ['object', 'null'],
  allOf: [
    when(first, { allOf: [link('D')] }),
    link('E'),
    when(last, { allOf: [link('D')] }),
  ],
});
const contested = {
  D: nullable({
    next: when('/a !== 9', {
      ...link('D'),
      properties: { z: { ...number, default: 1 } },
    }),
  }),
  E: nullable({
    next: { ...link('E'), properties: { z: { ...number, default: 2 } } },
  }),
};

it('asks where a declaration stands only where conditions decide it', () => {
  const listAsked = (top: object) =>
    compileTemplates({ top }, contested).flatMap((graph) =>
      [...(graph.selections?.values() ?? [])].flatMap(({ placeOrder }) => [
        ...(placeOrder?.order.read.keys() ?? []),
      ]),
    );
  expect(listAsked(around('../a === 1', '../b === 1'))).not.toEqual([]);
  expect(
    listAsked({ type: ['object', 'null'], allOf: [link('D'), link('E')] }),
  ).toEqual([]);
});

it('asks one question for each declaration whose order can change, however many it is compared with', () => {
  const countAnswers = (count: number) => {
    const names = Array.from({ length: count }, (_, index) => 'D' + index);
    const $defs = Object.fromEntries(
      names.map((name, index) => [
        name,
        nullable({ rows: list(nullable({ v: { ...number, default: index } })) }),
      ]),
    );
    // Every definition comes once before all others and once behind them.
    const pieces = [...names, ...names.slice().reverse()].map((name, index) =>
      when(`/a === ${index}`, { allOf: [link(name)] }),
    );
    const templates = compileTemplates(
      { top: { type: ['object', 'null'], allOf: pieces } },
      $defs,
    );
    return templates.at(-1)!.answers!.size;
  };
  // Whether it applies and where it stands, for each and for the second one that stands for it (`repeatSite`). The last
  // definition has none, because nothing comes between its two ways.
  expect([3, 6, 12].map(countAnswers)).toEqual(
    [3, 6, 12].map((count) => 2 * count + 2 * (count - 1)),
  );
});

it.each([
  { a: 1, b: 0, last: 2 },
  { a: 0, b: 1, last: 1 },
  { a: 1, b: 1, last: 1 },
])(
  'gives a field below a recursion the default of the declaration that comes last (a $a, b $b)',
  ({ a, b, last }) => {
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          a: number,
          b: number,
          top: around('/a === 1', '/b === 1'),
        },
        $defs: contested,
      } as AuthoredSchema,
      defaultValue: { a, b, top: { next: { next: { next: null } } } } as never,
    });
    expect(root.find('/top/next/z')?.value).toBe(last);
    expect(root.find('/top/next/next/z')?.value).toBe(last);
  },
);

it.each([
  { name: 'alone after it', pieces: ['E', 'F'] },
  { name: 'alone before it', pieces: ['F', 'E'] },
])(
  'opens a piece that comes below a closed one and $name on every level of a recursion',
  ({ pieces }) => {
    // The model gives x = 3 on both levels: F applies, and only E waits for c.
    const uses = {
      E: { ...link('E'), allOf: [link('F')] },
      F: link('F'),
    };
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: { b: number, c: number, top: link('P') },
        $defs: {
          P: { allOf: pieces.map((name) => uses[name as keyof typeof uses]) },
          E: when('../c === 1', nullable({ y: number })),
          F: when(
            '../b === 2',
            nullable({
              b: number,
              c: number,
              x: { ...number, default: 3 },
              next: link('P'),
            }),
          ),
        },
      } as AuthoredSchema,
      defaultValue: { b: 2, c: 0, top: { b: 2, next: { b: 0 } } } as never,
    });
    expect(root.find('/top/x')?.value).toBe(3);
    expect(root.find('/top/next/x')?.value).toBe(3);
    expect(root.find('/top/next')?.value).toEqual({ b: 0, x: 3 });
  },
);

it('lets no field of a row be chosen by a condition its list needs itself to show', () => {
  const rows = list(link('Row'));
  const Row = {
    type: 'object',
    properties: { v: number, w: when('../v === 1', number) },
  };
  const [, free] = compileTemplates({ p: rows }, { Row });
  const around = {
    'its own condition': { p: when('../a === 1', rows) },
    'the condition of an object around it': {
      o: when('../a === 1', { type: 'object', properties: { p: rows } }),
    },
    'both, inside another list': {
      q: when(
        '../a === 1',
        list({
          type: 'object',
          properties: { p: when('../../../b === 1', rows) },
        }),
      ),
    },
  };
  for (const [name, properties] of Object.entries(around))
    expect(compileTemplates(properties, { Row }).at(-1)!.count, name).toBe(
      free.count,
    );
  // A selection can show the list by its other declaration, so the fields of this one are chosen.
  const pieces = [
    when('./a === 1', { properties: { p: rows } }),
    when('./b === 1', { properties: { p: { type: 'array' } } }),
  ];
  expect(
    compileTemplates({}, { Row }, { allOf: pieces }).at(-1)!.answers?.size,
  ).toBe(1);
});

/** The depth limit of each template, by the address of its root; the graph of the form comes first. */
const listLimits = (...form: Parameters<typeof compileTemplates>) =>
  compileTemplates(...form).map(({ depthLimit }) => depthLimit);

it('bounds the depth only where a template comes back to itself, and below it', () => {
  const Row = nullable({ v: number });
  expect(
    listLimits({ p: list(link('Row')), q: list(link('Row')) }, { Row }),
  ).toEqual([Infinity, Infinity]);
  const N = nullable({ v: number, rows: list(link('N')), own: list(number) });
  // The rows of `N`, those of `own` below them, and those of `beside`, which no recursion holds.
  expect(
    listLimits({ rows: list(link('N')), beside: list(link('Row')) }, { N, Row }),
  ).toEqual([Infinity, 512, Infinity, 512]);
});

it('bounds a recursion that closes through a template another place opened first', () => {
  const $defs = {
    A: nullable({ v: number, bs: list(link('B')) }),
    B: nullable({ w: number, as: list(link('A')) }),
  };
  expect(
    listLimits({ bs: list(link('B')), as: list(link('A')) }, $defs),
  ).toEqual([Infinity, 512, 512]);
});

it('keeps the authored addresses below a reference that names a field of the form', () => {
  const next = { $ref: '#/properties/s' };
  const compiled = compileTemplates(
    { s: nullable({ v: number, d: when('../v === 1', number), next }) },
    {},
  );
  // A child addressed by its place of use would be a field of its own, outside the recursion.
  expect(compiled).toHaveLength(2);
  const region = compiled[1];
  expect(region.propertyRegions!.get(region.key.indexOf('next', 1))).toBe(
    region,
  );
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        s: nullable({
          v: number,
          d: { ...number, controls: { derived: '../v + 1' } },
          next,
        }),
      },
    } as AuthoredSchema,
    defaultValue: { s: { v: 1, next: { v: 2, next: null } } } as never,
  });
  expect(root.find('/s/next/d')?.value).toBe(3);
});
