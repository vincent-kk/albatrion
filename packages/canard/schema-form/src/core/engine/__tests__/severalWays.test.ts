import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type ArrayNode, SetValueOption } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { blueprint } from '../processes/compile';

/** One definition reaches an address by several declarations, and each of them keeps what it says there. */
const number = { type: 'number' };
const refer = (name: string) => ({ $ref: '#/$defs/' + name });
const when = (active: string, schema: object) => ({
  ...schema,
  controls: { active },
});
const listing = (items: object) => ({
  properties: { p: { type: 'array', items } },
});
/** An object that holds itself again. */
interface Level {
  readonly n: Level;
}
const open = (schema: object, defaultValue: object) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema,
    defaultValue: defaultValue as never,
  });

describe('a definition two alternatives bring', () => {
  const D = {
    type: 'object',
    properties: { x: { ...number, default: 2 }, y: number },
  };
  const spellings: Record<string, readonly [object, object]> = {
    'by the reference alone': [refer('D'), refer('D')],
    'with a title beside it': [
      { ...refer('D'), title: 'a' },
      { ...refer('D'), title: 'b' },
    ],
    'by two equal definitions': [refer('D'), refer('E')],
    'written in place': [D, D],
  };
  it.each(Object.entries(spellings))(
    'gives no setting, as neither is the sole declaration: %s',
    (_name, [left, right]) => {
      for (const keyword of ['oneOf', 'anyOf']) {
        const value = { a: 1, p: [{ y: 1 }] };
        const properties = { a: number };
        const $defs = { D, E: D };
        const both = { [keyword]: [listing(left), listing(right)] };
        expect(open({ properties, $defs, ...both }, value).value).toEqual(
          value,
        );
        const sole = { [keyword]: [listing(left)] };
        expect(open({ properties, $defs, ...sole }, value).value).toEqual({
          a: 1,
          p: [{ x: 2, y: 1 }],
        });
      }
    },
  );

  it('keeps the settings of a conjunction beside an alternative', () => {
    const root = open(
      {
        ...listing(refer('B')),
        anyOf: [listing(refer('D')), listing(refer('D'))],
        $defs: { D, B: refer('D') },
      },
      { p: [] },
    );
    root.setValue({ p: [{}] }, SetValueOption.Overwrite);
    expect(root.value).toEqual({ p: [{ x: 2 }] });
  });
});

it('takes the setting of the last declaration when a tag moves it, though every declaration of the field applies', () => {
  const branch = (kind: number, more: object = {}) => ({
    properties: { kind: { ...number, const: kind }, ...more },
  });
  const root = open(
    {
      properties: { kind: number },
      controls: { discriminator: 'kind' },
      allOf: [listing(refer('D')), listing(refer('E'))],
      oneOf: [branch(0, listing(refer('D')).properties), branch(1)],
      $defs: {
        D: {
          type: 'object',
          properties: { x: { ...number, default: 2 }, y: number },
        },
        E: {
          type: 'object',
          properties: { x: { ...number, default: 3 }, y: number },
        },
      },
    },
    { kind: 0, p: [{ y: 1 }] },
  );
  expect(root.value).toEqual({ kind: 0, p: [{ x: 2, y: 1 }] });
  root.setValue({ kind: 1, p: [{ y: 1 }] }, SetValueOption.Overwrite);
  expect(root.value).toEqual({ kind: 1, p: [{ x: 3, y: 1 }] });
});

it('takes the setting of the last declaration on every level, with an alternative between two ways of another one', () => {
  const definition = (name: string, value: number) => ({
    type: 'object',
    properties: {
      g: number,
      y: { ...number, default: value },
      n: when('../g === 1', refer(name)),
    },
  });
  const root = open(
    {
      properties: { b: number },
      allOf: [
        listing(refer('D')),
        listing(refer('E')),
        { anyOf: [listing(refer('D'))] },
        when('./b === 1', listing(refer('D'))),
      ],
      $defs: { D: definition('D', 11), E: definition('E', 51) },
    },
    { b: 0 },
  );
  const p = [{ g: 1, n: { g: 1, n: { g: 0 } } }];
  root.setValue({ p }, SetValueOption.Merge);
  expect(root.value).toEqual({
    b: 0,
    p: [{ g: 1, y: 51, n: { g: 1, y: 51, n: { g: 0, y: 51 } } }],
  });
  root.setValue({ b: 1, p }, SetValueOption.Overwrite);
  expect(root.value).toEqual({
    b: 1,
    p: [{ g: 1, y: 11, n: { g: 1, y: 11, n: { g: 0, y: 11 } } }],
  });
});

it('lays out the keys by the first declaration below a recursion, though a later one gives the settings', () => {
  const D = {
    type: 'object',
    properties: { y: number, x: number, n: refer('D') },
  };
  const E = {
    type: 'object',
    properties: { x: number, y: number, n: refer('E') },
  };
  const row = { x: 1, y: 2, n: { x: 1, y: 2, n: { x: 1, y: 2 } } };
  const root = open(
    {
      allOf: [
        listing(refer('D')),
        listing(refer('E')),
        listing({ ...refer('D'), title: 'again' }),
        listing(refer('D')),
      ],
      $defs: {
        D: {
          ...D,
          properties: { ...D.properties, n: when('../x === 1', refer('D')) },
        },
        E: {
          ...E,
          properties: { ...E.properties, n: when('../x === 1', refer('E')) },
        },
      },
    },
    { p: [row] },
  );
  const [first] = (root.value as { p: [Level] }).p;
  expect(
    [first, first.n, first.n.n].map((level) => Object.keys(level)),
  ).toEqual([
    ['y', 'x', 'n'],
    ['y', 'x', 'n'],
    ['y', 'x'],
  ]);
});

it('gives a field the type of the first declaration that applies, though the same one applies again after another', () => {
  // The types exclude each other, so the first one decides what the field is and the report names the other.
  const D = {
    type: 'object',
    properties: { n: { type: 'array', items: number } },
  };
  const E = {
    type: 'object',
    properties: { n: { type: 'object', properties: { z: number } } },
  };
  const root = open(
    {
      properties: { a: number, b: number, c: number },
      allOf: [
        when('./a === 1', listing(refer('D'))),
        when('./b === 1', listing(refer('E'))),
        when('./c === 1', listing(refer('D'))),
      ],
      $defs: { D, E },
    },
    { a: 0, b: 0, c: 1, p: [{ n: [1] }] },
  );
  const write = (value: object) =>
    root.setValue(value as never, SetValueOption.Merge);
  // The input ends with an error, after the form shows what it chose.
  expect(() => write({ a: 1, b: 1 })).toThrow('conflict at /p/0/n');
  expect(root.find('/p/0/n')?.type).toBe('array');
  // The same conflict goes on under another type of node, so it is not told again.
  write({ a: 0 });
  expect(root.find('/p/0/n')?.type).toBe('object');
});

describe('the shown schema of a row that several references bring', () => {
  const rowsOf = (items: object, ...pieces: object[]) => ({
    properties: { m: number, x: { type: 'array', items, ...Object.assign({}, ...pieces) } },
  });

  it('has a reference before its target where the first of two ways alone is left out', () => {
    // `a` refers to `d`. The first way to `d` is by the first `a`, so the lists begin with what `a` states. A clause that two
    // ways bring stands there once.
    const $defs = {
      d: { type: 'object', allOf: [{ title: 'd' }], required: ['d'] },
      a: { ...refer('d'), allOf: [{ title: 'a' }], required: ['a'] },
      A: { type: 'array', items: refer('a') },
    };
    const inner = { type: 'array', items: refer('d') };
    const root = open(
      {
        ...rowsOf(
          refer('A'),
          { oneOf: [{ controls: { active: false }, items: refer('A') }, when('/m === 0', { items: inner })] },
          { anyOf: [{ items: refer('A') }] },
        ),
        $defs,
      },
      { m: 0, x: [[{}]] },
    );
    expect(root.find('/x/0/0')?.jsonSchema).toMatchObject({
      required: ['a', 'd'],
      allOf: [{ title: 'a' }, { title: 'd' }],
    });
  });

  it('shows the reference of the last definition and not the one that leads to it', () => {
    const $defs = {
      D: { type: 'object', properties: { q: number } },
      A: { type: 'object', ...refer('D'), properties: { p: number } },
      B: { type: 'object', ...refer('D') },
    };
    const lists = (name: string, active?: string) => ({
      properties: { x: { type: 'array', items: refer(name) } },
      ...(active && { controls: { active } }),
    });
    const root = open(
      {
        ...rowsOf(refer('B')),
        oneOf: [lists('B'), { allOf: [lists('A')], controls: { active: './m === 0' } }],
        anyOf: [lists('B', './m === 1'), lists('A', './m === 0')],
        $defs,
      },
      { m: 0, x: [{}] },
    );
    expect(root.find('/x/0')?.jsonSchema).toMatchObject(refer('D'));
  });
});

it('tells whether a row can be null as the field with the same declarations does', () => {
  const nullable = { type: ['object', 'null'], properties: { x: number } };
  const strict = { type: 'object', properties: { x: number } };
  for (const pieces of [
    [nullable, strict],
    [strict, nullable],
  ]) {
    const root = open(
      {
        allOf: pieces.map((piece) => ({
          properties: { f: piece, p: { type: 'array', items: piece } },
        })),
      },
      { f: {}, p: [{}] },
    );
    expect(root.find('/p/0')?.isNullable).toBe(root.find('/f')?.isNullable);
  }
});

it('narrows the type of a row by an alternative beside it, as it does for a field', () => {
  const $defs = {
    D: { type: ['object', 'null'], properties: { x: number } },
    E: { type: 'object', properties: { y: number } },
  };
  const { D, E } = $defs;
  const readTypes = (one: object, other: object) => {
    const state = (schema: object) => ({ p: schema, l: { type: 'array', items: schema } });
    const root = open(
      { properties: state(one), anyOf: [{ properties: state(other) }], $defs },
      { p: { x: 5 }, l: [{ x: 5 }] },
    );
    return ['/p', '/l/0'].map((path) => Object(root.find(path)?.jsonSchema).type as unknown);
  };
  for (const [one, other] of [[refer('D'), refer('E')], [refer('D'), E], [D, refer('E')], [D, E], [refer('E'), refer('D')]])
    expect(readTypes(one, other)).toEqual(['object', 'object']);
  const [field, row] = readTypes(refer('D'), refer('D'));
  expect(row).toEqual(field);
});

it.each<[string, object, readonly [unknown, unknown]]>([
  ['a number', number, [1, 2]],
  ['a list', { type: 'array', items: number }, [[1], [2]]],
  ['an object', { type: 'object', properties: { id: number } }, [{ id: 1 }, { id: 2 }]],
])('lets the later of two branches with one tag give the setting where the tag is %s', (_, tag, [chosen, other]) => {
  // Branches of two keywords can share a tag; those of one cannot.
  const row = (value: number) => ({ type: 'object', properties: { x: { ...number, default: value } } });
  for (const [first, last] of [
    [refer('D'), refer('D')],
    [refer('D'), refer('E')],
    [row(1), row(1)],
  ]) {
    const branch = (value: unknown, items: object) => ({
      properties: { k: { ...tag, const: structuredClone(value) }, r: { type: 'array', items } },
    });
    const root = open(
      {
        controls: { discriminator: 'k' },
        properties: { k: tag },
        oneOf: [branch(chosen, first)],
        anyOf: [branch(chosen, row(2)), branch(other, last)],
        $defs: { D: row(1), E: row(1) },
      },
      { k: chosen, r: [{}] },
    );
    expect(root.find('/r/0/x')?.value).toBe(2);
  }
});

it('puts the declared names of an inserted row first, also where another list uses the same definitions', () => {
  // The condition is closed, so nothing gives the row a field `c`. Its name is declared all the same.
  const holds = (items: object) => ({
    type: 'object',
    properties: { mode: number, values: { type: 'array' } },
    allOf: [when('./mode === 0', { properties: { values: { type: 'array', ...items } } })],
  });
  const $defs = {
    Row: { type: 'object', properties: { c: number } },
    Part: { type: 'object', properties: { z: { type: 'array', prefixItems: [refer('Row')] } } },
    P: holds({ prefixItems: [refer('Part')] }),
    Q: holds({ items: refer('Part') }),
  };
  const left = { type: 'array', prefixItems: [refer('P')] };
  const right = { type: 'array', items: refer('Q') };
  for (const properties of [{ left }, { right, left }]) {
    const root = open({ properties, $defs }, { left: [{ values: [] }] });
    const values = root.find('/left/0/values') as ArrayNode;
    values.insert(0, { z: [{ b: 1, c: 2 }] } as never);
    expect(JSON.stringify(values.value)).toBe('[{"z":[{"c":2,"b":1}]}]');
  }
});

it('narrows by the type of a definition only the alternatives in which it is chosen now', () => {
  const chosen = (key: string) => when(`/${key} === 1`, refer('T'));
  const root = open(
    {
      properties: {
        a: number,
        b: number,
        p: {
          type: ['string', 'number', 'null'],
          anyOf: [
            { type: ['string', 'number'], allOf: [chosen('a')] },
            { type: ['string', 'null'], allOf: [chosen('b')] },
          ],
        },
      },
      $defs: { T: number },
    },
    { a: 0, b: 0 },
  );
  const readTypes = (a: number, b: number) => {
    root.setValue({ a, b } as never, SetValueOption.Merge);
    return Object(root.find('/p')?.jsonSchema).type as unknown;
  };
  expect(readTypes(0, 0)).toEqual(['string', 'number', 'null']);
  expect(readTypes(1, 0)).toEqual(['string', 'number', 'null']);
  expect(readTypes(0, 1)).toEqual(['string', 'number']);
});

it('counts no reference for a piece that says nothing but `$ref`, so that neighbours keep their order', () => {
  const D = { type: 'object', properties: { m: { type: ['number', 'null'] } } };
  const holding = (first: string, second: string) => ({
    type: 'object',
    properties: { m: { type: ['number', 'string', 'null'] } },
    oneOf: [
      { ...refer(first), properties: { m: { type: 'string' } } },
      { ...refer(second), properties: { m: { type: ['number', 'string'] } } },
    ],
  });
  /** Load the form, whose types contradict each other, and read which declaration ends what they have in common. */
  const readConflict = (first: string, second: string) => {
    const $defs = { D, E: D, C: holding(first, second) };
    try {
      open({ allOf: [refer('C')], $defs }, { m: 5 });
    } catch (error) {
      return Object(Object(error).details).schemaPath as unknown;
    }
    return undefined;
  };
  expect(readConflict('D', 'E')).toBe('#/$defs/D/properties/m');
  expect(readConflict('D', 'D')).toBe('#/$defs/D/properties/m');
});

it('takes the first type at one rank from the kinds that come first, as the form written out does', () => {
  const piece = (name: string, type: unknown) => ({
    ...refer(name),
    properties: { m: { type } },
  });
  const $defs = {
    D: when('/a !== 2', { properties: { m: { type: ['string', 'null'] } } }),
    E: when('/a !== 2', { properties: { m: { type: ['string', 'null'] } } }),
    B: { allOf: [piece('D', 'number'), when('/a !== 0', refer('D'))] },
    C: { allOf: [piece('D', 'number'), when('/a !== 0', refer('E'))] },
  };
  /** A branch states a text before the pieces that state a number. */
  const readConflict = (name: string) => {
    try {
      open(
        {
          properties: { a: number },
          $defs,
          oneOf: [piece(name, 'string'), when('/a !== 0', refer(name))],
        },
        { a: 1, m: 5 },
      );
    } catch (error) {
      return Object(Object(error).details).schemaPath as unknown;
    }
    return undefined;
  };
  expect(readConflict('C')).toBe('#/$defs/C/allOf/0/properties/m');
  expect(readConflict('B')).toBe('#/$defs/B/allOf/0/properties/m');
});

it('reports a condition that throws where the open way of its definition stands', () => {
  const failing = (name: string) => ({
    allOf: [
      when('/go !== 1 || JSON.parse("{")', { properties: { [name]: number } }),
    ],
  });
  const root = open(
    {
      properties: { g: number, go: number },
      allOf: [when('/g !== 0', refer('A')), refer('E'), refer('A')],
      $defs: { A: failing('y'), E: failing('z') },
    },
    { g: 0, go: 0 },
  );
  const read = (): unknown[] => {
    try {
      root.setValue({ go: 1 } as never, SetValueOption.Merge);
    } catch (error) {
      return Object(Object(error).details).errors.map(
        ({ details }: { details: { schemaPath: string } }) =>
          details.schemaPath,
      );
    }
    return [];
  };
  expect(read()).toEqual([
    '#/$defs/E/allOf/0/controls/active',
    '#/$defs/A/allOf/0/controls/active',
  ]);
});

it('keeps a definition apart from the piece that says nothing but the reference to it', () => {
  const deriving = (by: number) => ({
    properties: { z: { ...number, controls: { derived: `../s + ${by}` } } },
  });
  const nested = { allOf: [{ allOf: [refer('F')] }] };
  const root = open(
    {
      properties: {
        a: number,
        p: {
          ...refer('A'),
          allOf: [refer('B'), when('/a !== 1', { allOf: [refer('A')] })],
        },
      },
      $defs: {
        A: { properties: { k: { type: 'array', items: nested } } },
        B: {
          properties: {
            k: { type: 'array', items: { ...refer('D'), allOf: [refer('F')] } },
          },
        },
        D: deriving(0),
        F: deriving(2),
      },
    },
    { a: 1, p: { k: [{ s: 3 }] } },
  );
  // `F` comes last by the piece beside the reference to `D`; the piece below `A` that leads to it as well stays behind.
  expect(root.value).toEqual({ a: 1, p: { k: [{ s: 3, z: 5 }] } });
});

it('refuses contradicting types at the declaration that comes later without a condition', () => {
  const p = (first: string) => ({
    allOf: [
      when('../a === 1', refer(first)),
      { type: 'string' },
      refer('N'),
    ],
  });
  const refuse = (first: string) => () =>
    open({ properties: { a: number, p: p(first) }, $defs: { N: number, M: number } }, {});
  // `N` comes first under a condition, and always only after the text.
  for (const first of ['M', 'N'])
    expect(refuse(first)).toThrow(
      expect.objectContaining({
        code: 'JSON_SCHEMA_ERROR.ALL_OF_TYPE_REDEFINITION',
        details: expect.objectContaining({ schemaPath: '#/$defs/N' }),
      }),
    );
});

it('names the branch that contradicts a field first without a condition', () => {
  const N = { properties: { m: number } };
  const p = {
    type: 'object',
    properties: { m: { type: 'string' } },
    allOf: [when('../a === 1', refer('E'))],
    // `E` brings `N` under a condition before this branch, and always only within it.
    oneOf: [{ anyOf: [{ ...refer('E'), ...N }] }],
  };
  const $defs = { N, E: { oneOf: [refer('N')] } };
  expect(() => open({ properties: { a: number, p }, $defs }, {})).toThrow(
    expect.objectContaining({
      code: 'JSON_SCHEMA_ERROR.SHARED_NODE_KIND_CONFLICT',
      details: expect.objectContaining({
        schemaPath: '#/properties/p/oneOf/0/anyOf/0/properties/m',
      }),
    }),
  );
});

it('reads loaded data with a definition that two ways bring below a field with a condition', () => {
  const F = { type: 'object', properties: { x: { ...number, default: 7 } } };
  const start = { properties: { t: { ...number, default: 1 } } };
  const read = (other: string) => {
    const p = {
      type: 'object',
      controls: { active: '../c !== 1' },
      properties: { t: number },
      allOf: [refer('F'), when('./x === undefined', start)],
      oneOf: [when('./t === 1', refer(other))],
    };
    const form = { properties: { p }, $defs: { F, G: F } };
    return open(form, { p: { x: null } }).value;
  };
  expect(read('G')).toEqual({ p: { t: 1, x: 7 } });
  expect(read('F')).toEqual({ p: { t: 1, x: 7 } });
});

it('shows the keywords of a field in the order of the ways that are open when it opens', () => {
  const D = { type: 'object', title: 'D', properties: { x: number } };
  const rows = { items: { type: 'object', ...refer('D') } };
  const readKeywords = (...allOf: object[]) =>
    Object.keys(
      open(
        {
          properties: { a: number, l: { type: 'array', allOf } },
          $defs: { D, P: rows, Q: rows },
        },
        { a: 0, l: [{}] },
      ).find('/l/0')!.jsonSchema,
    );
  const written = ['$ref', 'title', 'type', 'properties'];
  expect(readKeywords(refer('Q'))).toEqual(written);
  expect(readKeywords(refer('P'), when('/a === 1', refer('Q')))).toEqual(written);
  expect(readKeywords(when('/a === 1', refer('P')), refer('Q'))).toEqual(written);
});

it('lists what two ways bring once, where the last open one stands, so that the list ends with the shown title', () => {
  const allOf = [refer('One'), refer('B'), when('/a !== 1', refer('Two'))];
  const root = open(
    {
      properties: { a: number, p: { type: 'string', allOf } },
      $defs: {
        A: { allOf: [{ title: 'A' }] },
        B: { allOf: [{ title: 'B' }] },
        One: { allOf: [refer('A')] },
        Two: { allOf: [refer('A')] },
      },
    },
    { a: 0 },
  );
  const p = root.find('/p')!;
  expect(p.jsonSchema).toMatchObject({
    title: 'A',
    allOf: [...allOf, refer('A'), { title: 'B' }, refer('A'), { title: 'A' }],
  });
  root.find('/a')!.setValue(1 as never);
  expect(p.jsonSchema).toMatchObject({
    title: 'B',
    allOf: [...allOf, refer('A'), { title: 'A' }, { title: 'B' }],
  });
});

describe('a definition that an open branch without its container brings as well', () => {
  const S = { properties: { y: { ...number, default: 2 } } };
  /** Read the default at the load, with and without what narrows a branch. */
  const readDefaults = (...branches: object[]) =>
    [0, 1].map((a) => {
      const p = { type: ['object', 'null'], anyOf: branches };
      const form = { properties: { a: number, p }, $defs: { S, T: S } };
      return open(form, { a, p: {} }).find('/p/y')?.value as unknown;
    });
  const barred = (name: string) => ({ ...refer(name), type: 'null' });
  const narrowed = (name: string) => ({
    ...refer(name),
    allOf: [when('/a === 1', { type: 'null' })],
  });

  it('gives its fields as the only shape where the other branch takes no object', () => {
    expect(readDefaults(refer('S'), barred('T'))).toEqual([2, 2]);
    expect(readDefaults(refer('S'), barred('S'))).toEqual([2, 2]);
  });

  it('gives them as the only shape while a condition keeps the other branch from taking an object', () => {
    expect(readDefaults(refer('S'), narrowed('T'))).toEqual([undefined, 2]);
    expect(readDefaults(refer('S'), narrowed('S'))).toEqual([undefined, 2]);
  });

  it('brings its rows where a branch first gives them, which the warnings follow', () => {
    const rows = { items: { type: 'object', controls: { readOnly: true } } };
    const listWarnings = (...anyOf: object[]) => {
      const paths: string[] = [];
      const p = { type: ['array', 'null'], anyOf };
      const form = {
        type: 'object',
        properties: { p },
        $defs: { D: rows, E: rows },
      };
      blueprint(form as Parameters<typeof blueprint>[0], {
        collect: ({ schemaPath }) => paths.push(schemaPath),
      });
      return paths;
    };
    const [D, E] = ['#/$defs/D/items', '#/$defs/E/items'];
    expect(listWarnings(refer('D'), refer('E'))).toEqual([D, E]);
    expect(listWarnings(barred('D'), refer('E'), refer('D'))).toEqual([E, D]);
  });

  it('gives them as the only shape below a recursive property as well', () => {
    const next = { ...refer('H'), controls: { active: '../more === 1' } };
    const D = {
      properties: { x: { ...number, default: 7 }, more: number, next },
    };
    const H = { type: ['object', 'null'], anyOf: [refer('D'), barred('D')] };
    const more = { more: 1, next: { more: 1, next: { more: 0 } } };
    const root = open(
      { properties: { p: refer('H') }, $defs: { D, H } },
      { p: more },
    );
    expect(
      ['/p/x', '/p/next/x', '/p/next/next/x'].map(
        (path) => root.find(path)?.value,
      ),
    ).toEqual([7, 7, 7]);
  });
});
