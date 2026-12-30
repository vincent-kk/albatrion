import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { type ArrayNode, type FieldNode, readFieldNodeOwnSchema } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { FieldNodeEventType } from '../structures/record';
import { openListsInRows } from './fixtures/absentRows.setup';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
const string = { type: 'string' };
const when = (active: string, piece: Schema) => ({
  ...piece,
  controls: { active },
});
const open = (schema: Schema, defaultValue: unknown = {}) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as AuthoredSchema,
    defaultValue: defaultValue as never,
    validator: createTestValidator(),
  }) as FieldNode;
const findList = (root: FieldNode) => root.find('/p') as ArrayNode;
/** A form with a list `p` that further pieces of the root can add to, and a number `on` for their conditions. */
const list = (p: Schema, more: Schema = {}): Schema => ({
  properties: { on: number, p: { type: 'array', ...p } },
  ...more,
});
const piece = (p: Schema) => ({ properties: { p } });
/** An object, or null, whose second alternative brings `y` while its pieces leave the object. Nothing chooses one. */
const openBranch = (pieces: readonly Schema[]): Schema => ({
  type: ['object', 'null'],
  properties: { k: number },
  anyOf: [
    { type: 'object', properties: { x: number } },
    { type: 'object', properties: { y: number }, allOf: pieces },
  ],
});
const readRows = (root: FieldNode) => findList(root).jsonSchema as Schema;

describe('a list without rows shows what its next row will show', () => {
  const D = { ...string, title: 'D', enum: ['a', 'b'] };
  const outside = [
    when('/on === 1', { title: 'on' }),
    when('../../on === 2', { title: 'two' }),
  ];
  const FORMS: Readonly<Record<string, Schema>> = {
    'brought by a reference': {
      ...list({ items: { $ref: '#/$defs/D' } }),
      $defs: { D },
    },
    'in two pieces': {
      ...list({ items: { ...string, title: 'A' } }),
      allOf: [piece({ items: { enum: ['a'] } })],
    },
    'beside a reference to the list': {
      properties: {
        on: number,
        p: { $ref: '#/$defs/L', items: { title: 'use' } },
      },
      $defs: { L: { type: 'array', items: D } },
    },
    'with pieces that ask outside of the row': list({
      items: { ...string, title: 'A', allOf: outside },
    }),
    'by a piece that a condition around the list opens': {
      ...list({ items: string }),
      allOf: [when('./on === 1', piece({ items: { title: 'on' } }))],
    },
    'by a definition that several pieces bring': {
      ...list({ items: string }),
      allOf: [
        when('./on === 1', piece({ items: { $ref: '#/$defs/D' } })),
        when('./on === 2', piece({ items: { $ref: '#/$defs/D' } })),
      ],
      $defs: { D: { title: 'D', allOf: outside } },
    },
    'with a field that waits for the pieces of an open branch': list({
      items: openBranch([
        when('/on === 1', { type: 'null' }),
        when('/on !== 0', { properties: { z: number } }),
      ]),
    }),
    'with a field that waits for a piece whose condition throws': list({
      items: openBranch([when('/on.none.deeper === 1', { type: 'null' })]),
    }),
    'without the fields of a row that a type outside leaves no object': list({
      items: {
        type: ['object', 'null'],
        allOf: [{ properties: { a: number } }, when('/on === 1', { type: 'null' }), when('/on === 2', { type: ['number', 'null'] })],
      },
    }),
    'without the fields of a field that a type outside leaves no object': list({
      items: {
        type: 'object',
        properties: { q: { type: ['object', 'null'], properties: { a: number }, allOf: [when('/on === 1', { type: 'null' })] } },
      },
    }),
    'that is a list itself': list({
      items: {
        type: 'array',
        items: { ...string, allOf: outside.slice(0, 1) },
      },
    }),
  };
  it.each(Object.entries(FORMS))('%s', (_, schema) => {
    for (const on of [0, 1, 2]) {
      const root = open(schema, { on });
      const { items } = readRows(root);
      findList(root).push();
      expect(items).toEqual(root.find('/p/0')!.jsonSchema);
      expect(readRows(root).items).toBe(items);
    }
  });

  describe('while its types have none in common', () => {
    const titled = { ...number, allOf: [when('/on === 1', { title: 'one' })] };
    const object = { type: 'object', properties: { x: titled } };
    const array = { type: 'array', items: { type: 'object', properties: { y: titled } } };
    const inField = (n: Schema) => ({ type: 'object', properties: { n } });
    const outside = (first: Schema, second: Schema): Schema => ({
      properties: { on: number },
      allOf: [
        when('/on !== 0', piece({ type: 'array', items: first })),
        when('/on === 1', piece({ type: 'array', items: second })),
      ],
    });
    it.each<[string, string, unknown, Schema]>([
      ['no field of an object', '/p/0/n', {}, outside(inField(object), inField(array))],
      ['no field of a definition that comes back', '/p/0/n', {}, {
        ...outside(inField({ $ref: '#/$defs/R' }), inField(array)),
        $defs: { R: { type: 'object', properties: { x: number, again: { $ref: '#/$defs/R' } } } },
      }],
      ['no field of the row itself', '/p/0', {}, outside(object, array)],
      ['no field where a piece of the row brings the other type', '/p/0', {}, list({ items: { ...object, allOf: [when('/on === 1', { type: 'string' })] } })],
      ['no `properties` that nobody writes', '/p/0/n', undefined, outside(inField({ type: 'object' }), inField(array))],
      ['the rows of a list that stays one', '/p/0/n', undefined, outside(inField(array), inField(object))],
      ['the rows as they are written where it is no list', '/p/0/n', undefined, outside(inField(string), inField(array))],
    ])('%s', (_, path, properties, schema) => {
      const root = open(schema, { on: 1, p: [] });
      const { items } = readRows(root);
      expect(() => findList(root).push()).toThrow('Active declarations conflict at ' + path);
      expect(items).toEqual(root.find('/p/0')!.jsonSchema);
      expect((root.find(path)!.jsonSchema as Schema).properties).toEqual(properties);
    });

    it('and the fields again once they have one', () => {
      const root = open(outside(inField(object), inField(array)), { on: 2, p: [] });
      const before = readRows(root);
      expect(before).toHaveProperty('items.properties.n.properties.x');
      root.find('/on')!.setValue(1 as never);
      expect(readRows(root)).toHaveProperty('items.properties.n.properties', {});
      root.find('/on')!.setValue(2 as never);
      expect(readRows(root)).toBe(before);
    });
  });

  describe('in the layout that its declarations pick', () => {
    const titled = { ...number, allOf: [when('/on === 1', { title: 'one' })] };
    const fields = { properties: { x: titled } };
    const rows = { items: { type: 'object', properties: { y: titled } } };
    const one = { ...titled, title: 'one' };
    const inField = (n: Schema) => ({ type: 'array', items: { type: 'object', properties: { n } } });
    const openBoth = (first: Schema, second: Schema) =>
      open({
        properties: { on: number },
        allOf: [
          when('/on !== 0', piece(inField(first))),
          when('/on === 1', piece(inField(second))),
        ],
      }, { on: 1, p: [] });
    it.each<[string, Schema, Schema, string]>([
      ['rows beside an object', { type: 'object', ...fields }, rows, 'items'],
      ['the rows of what a later piece makes an object', rows, { type: 'object', ...fields }, 'items'],
    ])('and leaves as written %s', (_, first, second, keyword) => {
      const root = openBoth(first, second);
      const { items } = readRows(root);
      findList(root).push();
      expect(items).toEqual(root.find('/p/0')!.jsonSchema);
      expect(items).toHaveProperty(['properties', 'n', keyword], second[keyword] ?? first[keyword]);
    });

    // The type leaves no object, so the fields of the earlier piece are in no layout.
    it.each<[string, Schema, Schema]>([
      ['a list', { type: 'array', ...rows }, { type: 'array', items: { type: 'object', properties: { y: one } } }],
      ['a tuple', { type: 'array', prefixItems: [titled] }, { type: 'array', prefixItems: [one] }],
    ])('which is that of %s where the type of a later piece says so', (_, second, shown) => {
      const root = openBoth(fields, second);
      const { items } = readRows(root);
      findList(root).push();
      expect(items).toEqual(root.find('/p/0')!.jsonSchema);
      expect(items).toHaveProperty('properties.n', shown);
    });
  });

  it('at the places of a tuple and after them, in the keywords the list writes', () => {
    const first = { ...string, title: 'first' };
    const rest = { ...number, title: 'rest' };
    const modern = readRows(
      open({
        ...list({ prefixItems: [first, number], items: rest }),
        allOf: [piece({ prefixItems: [{ enum: ['a'] }], items: { minimum: 3 } })],
      }),
    );
    expect(modern).toMatchObject({
      prefixItems: [{ ...first, enum: ['a'] }, number],
      items: { ...rest, minimum: 3 },
    });
    const legacy = readRows(
      open({
        ...list({
          items: [first, number],
          additionalItems: { $ref: '#/$defs/R' },
        }),
        $defs: { R: rest },
      }),
    );
    expect(legacy).toMatchObject({
      items: [first, number],
      additionalItems: rest,
    });
    expect(legacy).not.toHaveProperty('prefixItems');
  });

  it('in the order that a condition around the list gives the declarations, also in a list inside of the row', () => {
    const inner = (title: string): Schema => ({
      properties: { f: { type: 'array', items: { ...number, title } } },
    });
    const D = { $ref: '#/$defs/D' };
    for (const wrap of [(each: Schema) => each, (each: Schema) => ({ allOf: [each] })]) {
      const root = open({
        ...list({ items: { ...D, ...wrap(inner('use')) } }),
        allOf: [when('/on === 1', piece({ type: 'array', items: D }))],
        $defs: { D: { type: 'object', ...wrap(inner('target')) } },
      });
      for (const [on, title] of [
        [0, 'use'],
        [1, 'target'],
        [0, 'use'],
      ] as const) {
        root.find('/on')!.setValue(on as never);
        const shown = readRows(root);
        findList(root).push({ f: [5] } as never);
        expect(root.find('/p/0/f/0')!.jsonSchema).toHaveProperty('title', title);
        expect(shown).toHaveProperty('items.properties.f.items.title', title);
        findList(root).clear();
      }
    }
  });

  it('but no row that a closed piece alone declares', () => {
    const root = open(
      {
        ...list({ prefixItems: [string] }),
        allOf: [
          when('./on === 1', piece({ prefixItems: [string, number], items: number })),
        ],
      },
      { on: 0 },
    );
    expect(readRows(root).prefixItems).toHaveLength(1);
    expect(readRows(root)).not.toHaveProperty('items');
    root.find('/on')!.setValue(1 as never);
    expect(readRows(root).prefixItems).toHaveLength(2);
    expect(readRows(root)).toHaveProperty('items', number);
  });

  it('and a definition that comes back to itself as it is written', () => {
    const L = { type: 'array', title: 'L', items: { $ref: '#/$defs/L' } };
    const { items } = readRows(
      open({ ...list({ items: { $ref: '#/$defs/L' } }), $defs: { L } }),
    );
    expect(items).toMatchObject({ title: 'L', items: { $ref: '#/$defs/L' } });
  });

  describe('and at a definition that comes back all that every row has', () => {
    const D = { $ref: '#/$defs/D' };
    const object = (properties: Schema, more: Schema = {}) => ({ type: 'object', properties, ...more });
    const readItems = (items: Schema, definition: Schema, value: Schema = {}) =>
      readRows(open({ ...list({ items }), $defs: { D: definition } }, value)).items as Schema;

    it('beside a closed piece that brings it', () => {
      const items = {
        ...object({ m: object({ a: number }) }),
        allOf: [{ properties: { m: { properties: { b: number } } } }, when('/on === 1', D)],
      };
      const read = (on: number) => {
        const { m } = readItems(items, object({ m: D }), { on }).properties as Record<string, Schema>;
        return m.properties as Schema;
      };
      expect(read(0)).toEqual({ a: number, b: number });
      expect(Object.keys(read(1)).sort()).toEqual(['a', 'b', 'm']);
      expect(JSON.stringify(read(1).m)).toContain('#/$defs/D');
    });

    it('in the fields of the row, and in those below as they are written', () => {
      const { next } = readItems(
        D,
        object({ v: number, next: D }, { allOf: [{ properties: { u: string } }] }),
      ).properties as Record<string, Schema>;
      const below = next.properties as Record<string, Schema>;
      expect(Object.keys(below).sort()).toEqual(['next', 'u', 'v']);
      expect(below.next).toHaveProperty('$ref', D.$ref);
      expect(Object.keys(below.next.properties as Schema).sort()).toEqual(['next', 'u', 'v']);
    });

    it('in the rows of a list below, with what several declarations write', () => {
      const t = (more: Schema) => ({ t: { type: 'array', ...more } });
      const readT = (definition: Schema) => (readItems(D, definition).properties as Record<string, Schema>).t;
      expect(
        readT(object(t({ items: D }), { allOf: [{ properties: t({ items: { title: 'x' } }) }] })).items,
      ).toEqual({ ...D, title: 'x' });
      expect(
        readT(object(t({ items: { ...D, title: 'x' } }), { allOf: [{ properties: t({ items: { title: 'y' } }) }] })).items,
      ).toEqual({ allOf: [{ ...D, title: 'x' }, { title: 'y' }] });
      expect(
        readT(object(t({ prefixItems: [number, D] }), { allOf: [{ properties: t({ prefixItems: [{ title: 'x' }] }) }] })).prefixItems,
      ).toEqual([{ ...number, title: 'x' }, D]);
    });

    describe('in the order of the ways that are open to them', () => {
      const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
      const rows = (items: Schema) => ({ type: 'array', items });
      const A = object({ k: rows(refer('A')), n: refer('A'), w: number }, { title: 'A', type: ['object', 'null'] });
      const B = object({ w: number, n: refer('B'), k: rows(refer('B')) }, { title: 'B', type: ['object', 'null'] });
      /** One of them comes again under a condition: behind the other one it wins, and before it it lays out the fields. */
      const WAYS = {
        last: [refer('A'), refer('B'), when('/on === 1', refer('A'))],
        first: [when('/on === 1', refer('B')), refer('A'), refer('B')],
      };
      const CASES = [['last', 0, 'B'], ['last', 1, 'A'], ['first', 0, 'B'], ['first', 1, 'B']] as const;
      const read = (at: keyof typeof WAYS, on: number) => {
        const items = { allOf: WAYS[at] };
        const root = open({ ...list({ items }), $defs: { A, B } }, { on, p: [{ k: [], n: null }] });
        const { k, n } = (readRows(root).items as Schema).properties as Record<string, Schema>;
        (root.find('/p/0/k') as ArrayNode).push({ n: { n: { n: null } } });
        return {
          written: k.items as Schema,
          // A field that recurs is followed once, so the one in it is where the definition comes back.
          fields: ((n.properties as Schema).n as Schema).properties as Schema,
          row: root.find('/p/0/k/0')!,
          field: root.find('/p/0/k/0/n/n')!,
        };
      };
      it.each(CASES)('the clauses, where the last one gives the settings: a way that stands %s, open %i', (at, on, winner) => {
        const { written, row } = read(at, on);
        expect(row.jsonSchema).toHaveProperty('title', winner);
        expect((written.allOf as Schema[]).at(-1)).toEqual(refer(winner));
        expect(written.allOf).toHaveLength(2);
      });
      it.each<[string, Schema]>([
        ['that brings the other one', { $ref: '#/$defs/U', properties: { o: refer('A') } }],
        [
          'whose definition brings both',
          { $ref: '#/$defs/U', allOf: [{ properties: { o: refer('A') } }], properties: { o: refer('A') } },
        ],
      ])('the clauses, where a definition stands beside a reference %s', (_, items) => {
        const U = object({ o: refer('B') });
        const root = open({ ...list({ items }), $defs: { A, B, U } }, { p: [{ o: { k: [], n: null } }] });
        const { o } = (readRows(root).items as Schema).properties as Record<string, Schema>;
        const { items: written } = (o.properties as Record<string, Schema>).k;
        (root.find('/p/0/o/k') as ArrayNode).push({ n: null });
        expect(root.find('/p/0/o/k/0')!.jsonSchema).toHaveProperty('title', 'A');
        expect(((written as Schema).allOf as Schema[]).at(-1)).toEqual(refer('A'));
      });
      it.each<[string, (piece: Schema) => Schema, string]>([
        ['oneOf, which gives none beside other declarations', (piece) => ({ oneOf: [piece] }), 'B'],
        ['anyOf, which gives none beside other declarations', (piece) => ({ anyOf: [piece] }), 'B'],
        ['allOf, which gives them', (piece) => ({ allOf: [piece] }), 'A'],
      ])('the clauses, where a definition comes again by %s', (_, bring, winner) => {
        const items = (name: string) => piece({ items: refer(name) });
        const root = open(
          { ...list({}), allOf: [items('A'), items('B'), bring(items('A'))], $defs: { A, B } },
          { p: [{ k: [], n: null }] },
        );
        const { k } = (readRows(root).items as Schema).properties as Record<string, Schema>;
        (root.find('/p/0/k') as ArrayNode).push({ n: null });
        expect(root.find('/p/0/k/0')!.jsonSchema).toMatchObject({ ...refer(winner), title: winner });
        expect(((k.items as Schema).allOf as Schema[]).at(-1)).toEqual(refer(winner));
      });
      it.each(CASES)('the names, as the fields of the row stand: a way that stands %s, open %i', (at, on) => {
        const { fields, field } = read(at, on);
        expect(Object.keys(fields)).toEqual(field.children!.map(({ name }) => name));
      });
    });
  });
});

describe('a list leaves out what depends on the row', () => {
  const row = {
    type: 'object',
    properties: { kind: { ...number, default: 1 } },
    title: 'row',
    default: { kind: 1 },
  };
  const inner = { title: 'inner', allOf: [{ description: 'deep' }] };
  const other = { title: 'other' };
  const tagged = (kind: number, more: Schema) => ({
    properties: { kind: { const: kind } },
    ...more,
  });
  it.each<[string, Schema]>([
    ['a condition on its content', { allOf: [when('./kind === 1', inner)] }],
    [
      'a condition on its content and on the outside',
      { allOf: [when('./kind === 1 && /on === 1', inner)] },
    ],
    [
      'both sides of an `if`',
      { if: tagged(1, { required: ['kind'] }), then: inner, else: other },
    ],
    [
      'the branches chosen by a tag',
      {
        controls: { discriminator: 'kind' },
        oneOf: [tagged(1, inner), tagged(2, other)],
      },
    ],
    [
      'a condition outside, inside of such a piece',
      {
        allOf: [
          when('./kind === 1', { allOf: [when('/on === 1', inner)] }),
        ],
      },
    ],
  ])('%s', (_, chosen) => {
    const root = open(list({ items: { ...row, ...chosen } }), { on: 1 });
    const { items } = readRows(root) as { items: Schema };
    expect(items).toMatchObject({ title: 'row', default: { kind: 1 } });
    expect(items).not.toHaveProperty('description');
    // The conditional declarations stay as they are written.
    for (const key of ['allOf', 'if', 'then', 'else', 'oneOf'] as const)
      expect(items[key]).toEqual(chosen[key]);
    findList(root).push();
    expect(root.find('/p/0')!.jsonSchema).toHaveProperty('title', 'inner');
    expect(readRows(root).items).toBe(items);
  });

  it('a field of an open branch that waits for a condition on the row', () => {
    const root = open(
      list({ items: openBranch([when('./k === 1', { type: 'null' })]) }),
    );
    const { items } = readRows(root) as { items: { properties: Schema } };
    expect(Object.keys(items.properties)).toEqual(['k', 'x']);
    findList(root).push();
    const { properties } = root.find('/p/0')!.jsonSchema as { properties: Schema };
    expect(Object.keys(properties)).toEqual(['k', 'x', 'y']);
  });

  describe('a field that only some rows have, because a piece that asks the row carries its `active`', () => {
    const on = (active: string) => ({ controls: { active } });
    const row = (more: Schema): Schema => ({ type: 'object', properties: { r: number, b: number }, ...more });
    const D = { properties: { b: on('/on === 1') } };
    /** The rows, the fields all of them have while `on` is 0, and while it is 1. */
    const ROWS: Readonly<Record<string, readonly [items: Schema, closed: string[], open: string[]]>> = {
      'closed from outside': [row({ allOf: [when('./r === 1', D)] }), ['r'], ['r', 'b']],
      'by the tag of a branch': [
        {
          type: 'object',
          controls: { discriminator: 'r' },
          properties: { b: number },
          oneOf: [{ properties: { r: { const: 1 }, ...D.properties } }, { properties: { r: { const: 2 } } }],
        },
        ['r'],
        ['b', 'r'],
      ],
      'which asks the row itself': [row({ allOf: [when('./r === 1', { properties: { b: on('../r !== 1') } })] }), ['r'], ['r']],
      'on an object': [
        {
          type: 'object',
          properties: { r: number, b: { type: 'object', properties: { x: number } } },
          allOf: [when('./r === 1', D)],
        },
        ['r'],
        ['r', 'b'],
      ],
      'in a definition that two of them bring': [
        row({ allOf: [when('./r === 1', { $ref: '#/$defs/D' }), when('./r === 2', { $ref: '#/$defs/D' })] }),
        ['r'],
        ['r', 'b'],
      ],
      'in an open branch that waits for two conditions of its piece': [
        {
          type: ['object', 'null'],
          properties: { r: number, b: number },
          oneOf: [{ ...D, allOf: [when('./r === 1', { allOf: [when('/on !== 2', { type: 'null' })] })] }],
        },
        ['r'],
        ['r', 'b'],
      ],
      'in a piece that is closed from outside as well': [
        row({ allOf: [when('/on === 2', { allOf: [when('./r === 1', D)] })] }),
        ['r', 'b'],
        ['r', 'b'],
      ],
    };
    it.each(Object.entries(ROWS))('%s', (_, [items, closed, opened]) => {
      for (const [on, names] of [[0, closed], [1, opened]] as const) {
        const read = (shown: unknown) => Object.keys((shown as { properties: Schema }).properties);
        const openRows = (p: Schema) => readRows(open({ ...list(p), $defs: { D } }, { on }));
        expect(read(openRows({ items }).items)).toEqual(names);
        expect(read((openRows({ prefixItems: [items] }).prefixItems as Schema[])[0])).toEqual(names);
      }
    });
  });

  it('but keeps a field of an open branch that waits for a condition which throws', () => {
    const items = { type: ['object', 'null'], properties: { r: number }, oneOf: [{ properties: { z: number }, allOf: [when('(/none).a.b === 1', { type: 'null' })] }] };
    const root = open(list({ items }));
    const read = (shown: unknown) => Object.keys((shown as { properties: Schema }).properties);
    expect(read(readRows(root).items)).toEqual(['r', 'z']);
    for (const r of [1, 2]) {
      expect(() => findList(root).push({ r } as never)).toThrow();
      expect(read(root.find(`/p/${r - 1}`)!.jsonSchema)).toEqual(['r', 'z']);
    }
  });

  it.each([
    ['asks the row', './x === 6'],
    ['throws', '(/none).x === 1'],
    ['is closed from outside', '/on === 1'],
    ['is off', false],
  ])('but no field of a row whose own `active` %s', (_, active) => {
    const items = { type: 'object', title: 'row', properties: { x: number }, controls: { active } };
    const shown = readRows(open(list({ items }), { on: 0 })).items as Schema;
    expect(shown).toMatchObject({ title: 'row', properties: { x: number } });
    const named = { ...list({ items: { $ref: '#/$defs/R' } }), $defs: { R: items } };
    expect(readRows(open(named, { on: 0 })).items).toHaveProperty('properties.x', number);
  });

  it('and one that reads the place of the next row by any address', () => {
    const row = (active: string): Schema => ({
      type: 'object',
      properties: { v: number },
      allOf: [when(active, { title: 'T' })],
    });
    for (const address of ['./v', '../0/v', '/p/0/v']) {
      const tuple = open(list({ prefixItems: [row(address + ' === undefined')] }));
      expect((readRows(tuple).prefixItems as Schema[])[0]).not.toHaveProperty('title');
      const root = open(list({ items: row(address + ' === undefined') }));
      expect(readRows(root).items).not.toHaveProperty('title');
    }
    // Another place of the list is outside, and so is the first one as soon as a row stands there.
    const other = open(list({ prefixItems: [row('/p/1/v === undefined'), row('../0/v === undefined')] }));
    expect(readRows(other).prefixItems).toMatchObject([{ title: 'T' }, { title: 'T' }]);
    const root = open(list({ items: row('/p/0/v === 1') }));
    findList(root).push({ v: 1 } as never);
    expect(readRows(root).items).toHaveProperty('title', 'T');
    findList(root).clear();
    expect(readRows(root).items).not.toHaveProperty('title');
  });

  it('and one that reads the place behind the tuple that stands now, not behind a closed one', () => {
    const row = (address: string): Schema => ({
      type: 'object',
      properties: { k: number },
      allOf: [when(address + '/k === undefined', { title: 'T', default: {} })],
    });
    const tuple = (count: number) => ({ prefixItems: Array.from({ length: count }, () => ({ type: 'object', title: 'place' })) });
    const pieces = (base: number) => [when('/on === 1', tuple(base + 2)), when('/on === 2', tuple(base + 1))];
    // The number of open places with `on` at 0, 1 and 2.
    const LISTS: readonly (readonly [readonly number[], (items: Schema) => Schema])[] = [
      [[0, 2, 1], (items) => list({ items, allOf: pieces(0) })],
      [[1, 3, 2], (items) => list({ ...tuple(1), items, allOf: pieces(1) })],
      [[0, 2, 1], (items) => ({ ...list({ $ref: '#/$defs/L' }), $defs: { L: { type: 'array', items, allOf: pieces(0) } } })],
    ];
    for (const [ends, create] of LISTS)
      for (const at of [0, 1, 2, 3])
        for (const address of [`/p/${at}`, `../${at}`]) {
          const root = open(create(row(address)), { on: 0, p: [] });
          for (const length of [0, 1, 2]) {
            for (const on of [0, 1, 2]) {
              root.find('/on')!.setValue(on as never);
              const next = Math.max(length, ends[on]);
              const { items } = readRows(root) as { items: Schema };
              expect('title' in items, `${address}, ${length} rows, on ${on}`).toBe(next !== at);
            }
            findList(root).push({} as never);
          }
        }
  });

  it('and a piece whose condition is the `active` of a field as well, wherever the other use stands', () => {
    const D = { ...number, title: 'D', default: 3, controls: { active: '../a === 1' } };
    const own = { ...number, title: 'own', default: 4 };
    const field = (p: Schema, more: Schema = {}) => ({ ...more, properties: { p } });
    // Both uses of `D` have one condition. In the first piece it is the `active` of `p`, in the second one that of a piece.
    const pieces = (active: string) => [
      field({ $ref: '#/$defs/D' }, { controls: { active } }),
      field({ ...own, allOf: [{ $ref: '#/$defs/D' }] }),
    ];
    const openRow = (allOf: readonly Schema[], row?: Schema) => {
      const items = { type: 'object', properties: { a: number, b: number }, allOf };
      return open({ ...list({ items }), $defs: { D } }, { on: 0, p: row ? [row] : [] });
    };
    for (const order of [(each: Schema[]) => each, (each: Schema[]) => each.reverse()]) {
      const root = openRow(order(pieces('/on === 1')));
      expect(readRows(root).items).toHaveProperty('properties.p', expect.objectContaining({ title: 'own', default: 4 }));
      findList(root).push({} as never);
      expect(root.find('/p/0/p')!.jsonSchema).toMatchObject({ title: 'own', default: 4 });
      expect(root.find('/p/0/p')!.value).toBe(4);
      // A row that opens the first piece hides `p`, so not every row has it.
      const asking = order(pieces('./b === 1'));
      expect(readRows(openRow(asking)).items).not.toHaveProperty('properties.p');
      expect(openRow(asking, {}).find('/p/0/p')!.value).toBe(4);
      expect(openRow(asking, { b: 1 }).find('/p/0/p')).toBeNull();
    }
  });

  it('and a condition that throws while no row is there, without a report', () => {
    const throws = when('(/on).a.b === 1', { title: 'never' });
    const root = open(
      list({ items: { ...string, title: 'A', allOf: [throws] } }),
    );
    expect(readRows(root).items).toHaveProperty('title', 'A');
    expect(root.diagnostics.status).toBe('stable');
    expect(() => root.find('/on')!.setValue(1 as never)).not.toThrow();
  });
});

describe('a change of what the next row shows', () => {
  const tuple = [
    { ...string, allOf: [when('/on === 1', { title: 'on' })] },
    { $ref: '#/$defs/N' },
  ];
  const schema = { ...list({ prefixItems: tuple }), $defs: { N: number } };

  it('sends one event of the list, and none where nothing changed', () => {
    const root = open(schema, { on: 0 });
    const told = vi.fn();
    findList(root).subscribe(({ type }) => {
      if (type & FieldNodeEventType.UpdateJsonSchema) told();
    });
    root.find('/on')!.setValue(2 as never);
    expect(told).not.toHaveBeenCalled();
    root.find('/on')!.setValue(1 as never);
    expect(told).toHaveBeenCalledTimes(1);
  });

  it('is no change of the list at a place that has a row, until the row leaves', () => {
    const place = (more: Schema = {}) => ({ ...string, title: 'A', allOf: [when('/on === 1', { title: 'on' })], ...more });
    const closing = place({ controls: { active: '/off !== 1' } });
    const off = { properties: { off: number } };
    for (const [keyword, more] of [
      ['prefixItems', {}],
      ['items', { additionalItems: false }],
    ] as const) {
      const root = open(
        { ...list({ [keyword]: [closing, place()], ...more }), allOf: [off] },
        { on: 0, p: ['a'] },
      );
      let events = 0;
      findList(root).subscribe(({ type }) => {
        if (type & FieldNodeEventType.UpdateJsonSchema) events++;
      });
      const set = (path: string, value: number) => root.find(path)!.setValue(value as never);
      const readTitles = () => (readRows(root)[keyword] as Schema[]).map(({ title }) => title);
      // The second place has no row, so its change is one of the list. With a row there, nothing is left that could change.
      set('/on', 1);
      expect([events, readTitles()]).toEqual([1, ['on', 'on']]);
      findList(root).push('b' as never);
      const own = readFieldNodeOwnSchema(findList(root));
      events = 0;
      set('/on', 0);
      expect([events, readTitles()]).toEqual([0, ['A', 'A']]);
      expect(readFieldNodeOwnSchema(findList(root))).toBe(own);
      expect((readRows(root)[keyword] as Schema[])[0]).toBe(root.find('/p/0')!.jsonSchema);
      // What changed meanwhile shows when the place is empty, by a row that is taken out and by one that is closed.
      findList(root).pop();
      expect([events, readTitles()]).toEqual([1, ['A', 'A']]);
      set('/on', 1);
      events = 0;
      set('/off', 1);
      expect([events, readTitles()]).toEqual([0, ['on', 'on']]);
      set('/on', 0);
      expect([events, readTitles()]).toEqual([1, ['A', 'A']]);
    }
  });

  it('keeps the object of the list and of every place that did not change', () => {
    const root = open(schema, { on: 0 });
    const before = readRows(root);
    expect(readRows(root)).toBe(before);
    root.find('/on')!.setValue(2 as never);
    expect(readRows(root)).toBe(before);
    root.find('/on')!.setValue(1 as never);
    const [first, second] = readRows(root).prefixItems as Schema[];
    expect(first).toHaveProperty('title', 'on');
    expect(second).toBe((before.prefixItems as Schema[])[1]);
    root.find('/on')!.setValue(0 as never);
    expect(readRows(root)).toBe(before);
  });

  it('gives every list its old object when a condition returns, with another answer for each list', () => {
    const { root, lists } = openListsInRows(12);
    const before = lists.map(({ jsonSchema }) => jsonSchema);
    before.forEach((shown, a) => expect(shown).toHaveProperty('items.title', 'T' + a));
    root.find('/on')!.setValue(1 as never);
    for (const { jsonSchema } of lists) expect(jsonSchema).toHaveProperty('items.title', 'on');
    root.find('/on')!.setValue(0 as never);
    lists.forEach(({ jsonSchema }, a) => expect(jsonSchema).toBe(before[a]));
  });

  it('is read from both, the rows and the fields, of a row that can be a list or an object', () => {
    const title = { ...number, title: 'i', allOf: [when('/on === 1', { title: 'one' })] };
    const rows = { items: { ...number, title: 'r', allOf: [when('/on === 2', { title: 'two' })] } };
    const schema: Schema = {
      properties: { on: number, mode: number, p: { type: 'array' } },
      allOf: [
        when('./mode === 1', piece({ items: { type: 'object', properties: { a: title } } })),
        when('./mode === 2', piece({ items: { type: 'array', ...rows } })),
      ],
    };
    for (const [mode, path] of [
      [1, 'items.properties.a.title'],
      [2, 'items.items.title'],
    ] as const) {
      const root = open(schema, { mode, on: 0 });
      let events = 0;
      findList(root).subscribe(({ type }) => {
        if (type & FieldNodeEventType.UpdateJsonSchema) events++;
      });
      for (const on of [mode, 0, mode]) {
        root.find('/on')!.setValue(on as never);
        const shown = readRows(root);
        expect(shown).toEqual(readRows(open(schema, { mode, on })));
        expect(shown).toHaveProperty(path, on ? ['one', 'two'][mode - 1] : ['i', 'r'][mode - 1]);
        expect(readRows(root).items).toBe(shown.items);
      }
      expect(events).toBe(3);
    }
  });

  it('is undone with an input that fails', () => {
    const endless = {
      controls: { active: '/on === 1' },
      type: 'object',
      properties: { again: { $ref: '#/$defs/Endless' } },
      default: {},
    };
    const root = open(
      {
        ...list({ prefixItems: tuple }),
        properties: {
          on: number,
          p: { type: 'array', prefixItems: tuple },
          endless: { $ref: '#/$defs/Endless' },
        },
        $defs: { N: number, Endless: endless },
      },
      { on: 0 },
    );
    const before = readRows(root);
    expect(() => root.find('/on')!.setValue(1 as never)).toThrow('budget');
    expect(root.diagnostics.status).toBe('degraded');
    expect(readRows(root)).toBe(before);
  });

  it.each([{}, { omitTrailingEmpty: true }])(
    'asks a place of the list as a row that is pushed does, with options %j',
    (options) => {
      const items = {
        type: 'object',
        properties: {
          v: number,
          x: { ...number, controls: { active: '/p/1/v === undefined' } },
        },
      };
      const root = open(list({ items, options }), { p: [{ v: 1 }, {}] });
      const { items: next } = findList(root).jsonSchema as { items: Schema };
      findList(root).push();
      const names = root.find('/p/2')!.children!.map(({ name }) => name);
      expect(Object.keys(next.properties as Schema)).toEqual(names);
      expect(names).toEqual(['v', 'x']);
    },
  );

  it('reaches a handler of the list in the wave that made it', () => {
    const seen: unknown[] = [];
    const inject = (
      _: unknown,
      { jsonSchema }: { jsonSchema: { items: Schema } },
    ) => {
      seen.push(jsonSchema.items.title);
    };
    const items = {
      ...string,
      title: 'A',
      allOf: [when('/on === 1', { title: 'on' })],
    };
    const root = open(list({ items, controls: { inject } }), { on: 0, p: [] });
    seen.length = 0;
    root.setValue({ on: 1, p: ['a'] } as never);
    expect(seen).toEqual(['on']);
  });
});
