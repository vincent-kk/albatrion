import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import { writeOut } from '../../../../__tests__/fixtures/writeOut';
import { blueprint } from '../..';
import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

type Schema = Record<string, unknown>;

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
const when = (active: string, piece: Schema): Schema => ({ ...piece, controls: { active } });
const field = (p: Schema, active?: string): Schema => ({
  properties: { p },
  ...(active && { controls: { active } }),
});

/** Open the form with the shared definitions and the one with every way written out, and tell the field `p` of each. */
const readBoth = (form: Schema, value: unknown = {}, write?: readonly [path: string, value: unknown]) => {
  const schema = { type: 'object', ...form };
  return [schema, writeOut(schema)].map((jsonSchema) => {
    const root = nodeFromJSONSchema({
      jsonSchema: jsonSchema as AuthoredSchema,
      defaultValue: value as never,
    }) as FieldNode;
    if (write) root.find(write[0])!.setValue(write[1] as never);
    const p = root.find('/p');
    return { type: p?.type, strategy: p?.strategy, value: (root.value as Schema)?.p };
  });
};

describe('the kind of a field whose definitions several ways bring', () => {
  it.each<[string, Schema, Schema, string]>([
    ['a scalar type beside fields', number, { properties: { k: number } }, 'string'],
    ['the type null beside fields', { type: 'null' }, { properties: { k: number } }, 'string'],
    ['a scalar type beside an object', number, { type: 'object', properties: { k: number } }, 'string'],
  ])('leaves out a structure that a type excludes on each way: %s', (_, T, K, type) => {
    const p = {
      allOf: [
        when('/a === 1', { allOf: [refer('T'), when('/c === 1', refer('K'))] }),
        when('/b === 1', { allOf: [refer('T'), when('/c === 2', refer('K'))] }),
        { enum: ['s', 't'] },
      ],
    };
    const [shared, written] = readBoth({
      properties: { a: number, b: number, c: number, p },
      $defs: { T, K },
    });
    expect(shared).toEqual(written);
    expect(shared.type).toBe(type);
  });

  it.each<[string, Schema, Schema]>([
    ['an object', { type: 'object' }, number],
    ['fields', { properties: { k: number } }, number],
    ['fields beside null', { properties: { k: number } }, { type: 'null' }],
  ])('leaves out a structure that another type excludes on each way: %s', (_, K, other) => {
    const p = {
      allOf: [
        when('/a === 1', { allOf: [refer('K'), refer('X')] }),
        when('/b === 1', { allOf: [refer('K'), refer('T')] }),
        { enum: ['s'] },
      ],
    };
    const [shared, written] = readBoth({ properties: { a: number, b: number, p }, $defs: { K, X: other, T: other } });
    expect(shared).toEqual(written);
    expect(shared.type).toBe('string');
  });

  const nested = when('/s === 1', {
    allOf: ['/x === 1', '/y === 1'].map((active) => when(active, { allOf: [refer('W'), refer('T')] })),
  });
  const beside = when('/d === 1', { allOf: [refer('T'), refer('K')] });
  it.each<[string, Schema, Schema, string]>([
    ['a number and an object', number, { type: 'object' }, 'string'],
    ['a number and fields', number, { properties: {} }, 'string'],
    ['null and fields', { type: 'null' }, { properties: {} }, 'string'],
  ])('asks a way inside a condition with that condition: %s', (_, T, K, type) => {
    for (const pieces of [[nested, beside], [beside, nested]]) {
      const [shared, written] = readBoth({
        properties: { s: number, x: number, y: number, d: number, p: { allOf: [...pieces, { enum: ['t'] }] } },
        $defs: { W: refer('K'), T, K },
      });
      expect(shared).toEqual(written);
      expect(shared.type).toBe(type);
    }
  });

  it('has a node of null for a piece that stands alone by one way, whatever stands beside it by another', () => {
    const form = {
      properties: { a: number },
      allOf: [
        field(refer('H'), '/a === 1'),
        field({ ...refer('G'), properties: {} }, '/b === 1'),
      ],
      $defs: { G: { allOf: [when('/c === 1', { type: 'null' })] }, H: refer('G') },
    };
    const [shared, written] = readBoth(form, {}, ['/a', 1]);
    expect(shared).toEqual(written);
    expect(shared.type).toBe('null');
  });

  it('has a node of null for a piece whose other way stands beside an object that is not there', () => {
    const form = {
      properties: { a: number, c: number },
      allOf: [
        field({ allOf: [when('/a !== 1', refer('K')), { oneOf: [refer('T')] }] }, '/c !== 1'),
        field({ allOf: [refer('K')] }, '/a === 1'),
      ],
      $defs: { K: { type: 'null' }, T: { properties: {} } },
    };
    const [shared, written] = readBoth(form, { a: 1, c: 1 });
    expect(shared).toEqual(written);
    expect(shared.type).toBe('null');
  });

  it.each<[string, readonly Schema[]]>([
    ['before it', [field({ allOf: [refer('K')] }, '/d === 1'), field({ allOf: [refer('K'), refer('T')] }, '/a === 1')]],
    ['behind it', [field({ allOf: [refer('T'), refer('K')] }, '/a === 1'), field({ allOf: [refer('K')] }, '/d === 1')]],
  ])('has fields from a structure only on the way without a number beside it, that way %s', (_, allOf) => {
    const form = {
      properties: { a: number, d: number },
      allOf,
      $defs: { K: { properties: { k: number } }, T: number },
    };
    for (const [value, type] of [[{ a: 1, p: { k: 2 } }, 'number'], [{ d: 1, p: { k: 2 } }, 'object']] as const) {
      const [shared, written] = readBoth(form, value);
      expect(shared).toEqual(written);
      expect(shared.type).toBe(type);
    }
    for (const write of [['/a', 0], ['/d', 1]] as const) {
      const [shared, written] = readBoth(form, { a: 1, p: { k: 2 } }, write);
      expect(shared).toEqual(written);
    }
  });

  it.each<[string, (piece: Schema, active?: string) => Schema]>([
    ['as a piece of the field', (piece, active) => field({ allOf: [piece] }, active)],
    ['as the field', field],
  ])('is that of the first structure without a condition, also where another one comes before it under one, %s', (_, put) => {
    const form = {
      properties: { a: number },
      allOf: [put(refer('T'), '/a === 1'), put(refer('X')), put(refer('T'))],
      // Without a name in it, because a field that has rows and names at once is refused.
      $defs: { X: { properties: {} }, T: { items: number } },
    };
    const [shared, written] = readBoth(form, { p: { x: 2 } });
    expect(shared).toEqual(written);
    expect(shared).toMatchObject({ type: 'object', value: { x: 2 } });
  });

  const X = refer('X');
  it.each<[string, string, Schema, readonly Schema[]]>([
    ['can change where a definition stands before another one on its first way only', 'switchable', number, [when('/c === 1', X), when('/d === 1', { type: 'object' }), X, { enum: ['s'] }]],
    ['is one input where a later way without a condition still stands before the others', 'terminal', { type: ['object', 'string'] }, [when('/c === 1', X), X, { properties: { k: number } }]],
  ])('has a strategy that %s', (_, kind, definition, allOf) => {
    const schema = { type: 'object', properties: { c: number, d: number, p: { allOf } }, $defs: { X: definition } };
    const [shared, written] = [schema, writeOut(schema)].map(
      (each) => blueprint(each as AuthoredSchema).nodes.find(({ path }) => path === '/p')!.strategyCapability,
    );
    expect(shared).toEqual(written);
    expect(shared.kind).toBe(kind);
  });

  const text = { type: 'string' };
  it.each<[string, Schema, string, boolean]>([
    ['null', { type: 'null' }, 'null', true],
    ['a string', text, 'string', false],
    ['fields', { properties: { x: number } }, 'object', true],
  ])('is that of its own closed piece and none of a neighbour that does not apply: %s', (_, piece, type, isNullable) => {
    const own = field({ allOf: [when('/d === 1', piece)] }, '/c === 1');
    const other = field(number, '/a === 1');
    const branches = [{ t: { const: 'u' }, p: number }, { t: { const: 'v' }, p: { allOf: [when('/d === 1', piece)] } }];
    const forms: readonly [Schema, unknown][] = [
      [{ allOf: [own, other] }, { c: 1 }],
      [{ allOf: [other, own] }, { c: 1 }],
      [{ controls: { discriminator: 't' }, oneOf: branches.map((properties) => ({ properties })) }, { t: 'v' }],
    ];
    for (const [form, value] of forms) {
      const root = nodeFromJSONSchema({
        jsonSchema: { type: 'object', properties: { a: number, c: number, d: number }, ...form } as AuthoredSchema,
        defaultValue: value as never,
      }) as FieldNode;
      const read = () => [root.find('/p')!.type, root.find('/p')!.isNullable];
      expect(read()).toEqual([type, isNullable]);
      root.find('/d')!.setValue(1 as never);
      expect(read()).toEqual([type, isNullable]);
    }
  });

  it('is that of its own piece on the way that is open, where a neighbour with a type stands on another one', () => {
    const X = refer('X');
    const byTag = {
      properties: { c: number },
      controls: { discriminator: 't' },
      oneOf: [{ t: { const: 'u' }, p: { allOf: [X, number] } }, { t: { const: 'v' }, p: X }].map((properties) => ({ properties })),
      $defs: { X: { allOf: [when('/c === 1', { type: 'null' })] } },
    };
    const byPiece = {
      properties: { a: number, c: number, d: number },
      allOf: [when('/a === 1', { allOf: [refer('M'), field(number)] }), refer('M')],
      $defs: { M: { allOf: [when('/c === 1', refer('H'))] }, H: field({ allOf: [when('/d === 1', { type: 'null' })] }) },
    };
    for (const [form, value] of [[byTag, { t: 'v' }], [byPiece, { c: 1 }]] as const) {
      const [shared, written] = readBoth(form, value);
      expect(shared).toEqual(written);
      expect(shared.type).toBe('null');
    }
  });

  it.each<[string, Schema, string]>([
    ['fields', { properties: { k: number } }, 'object'],
    ['an object', { type: 'object' }, 'object'],
    ['a number', number, 'number'],
    ['rows', { items: number }, 'array'],
  ])('is null where a definition only narrows the branch that applies and gives another branch its kinds: %s', (_, kinds, type) => {
    const $defs = { K: kinds, N: { type: 'null' }, W: { allOf: [when('/c === 1', refer('K'))] } };
    const narrowed = { allOf: [when('/d === 1', { allOf: [refer('N'), refer('W')] })] };
    const branches = [{ p: narrowed }, { t: { const: 'v' }, p: refer('W') }];
    for (const order of [branches, [...branches].reverse()]) {
      const oneOf = order.map((properties) => ({ properties }));
      const form = { properties: { c: number, d: number }, controls: { discriminator: 't' }, oneOf, $defs };
      for (const value of [{}, { d: 1 }, { t: 'v' }]) {
        const [shared, written] = readBoth(form, value);
        expect(shared).toEqual(written);
        expect(shared.type).toBe('t' in value ? type : 'null');
      }
    }
  });

  it('is that of the piece that gives kinds first, where the first way to another one only narrows', () => {
    const $defs = { K: { type: 'object' }, N: { type: 'null' }, W: { allOf: [when('/c === 1', refer('K'))] } };
    const p = {
      allOf: [
        when('/a === 1', { allOf: [refer('N'), refer('W')] }),
        when('/d === 1', { allOf: [when('/c === 1', number), refer('W')] }),
      ],
    };
    const form = { properties: { a: number, c: number, d: number, on: number }, allOf: [field(p, '/on === 1')], $defs };
    const [shared, written] = readBoth(form, { on: 1 });
    expect(shared).toEqual(written);
    expect(shared.type).toBe('number');
  });

  it('is that of the node that holds the first way to the piece that decides it, not that of a node with a later way', () => {
    const form = {
      properties: { a: number },
      oneOf: [field({ allOf: [refer('N'), refer('W')] }), field(refer('W'))],
      $defs: {
        N: { type: 'null' },
        K: { properties: {} },
        W: { allOf: [when('/z === 1', refer('K')), when('/a === 1', { allOf: [refer('N')] })] },
      },
    };
    for (const a of [0, 1]) {
      const [shared, written] = readBoth(form, { a });
      expect(shared).toEqual(written);
      expect(shared.type).toBe('null');
    }
  });

  it.each<[string, Schema, Schema, unknown, string]>([
    ['an object beside rows', { items: number }, { type: 'object', properties: { e: number } }, { e: 1 }, 'object'],
    ['a list beside fields', { properties: { e: number } }, { type: 'array', items: number }, [1], 'array'],
  ])('is that of the container that a type states, where a structure implies the other one under the same condition: %s', (_, implied, stated, value, type) => {
    for (const [one, other] of [[implied, stated], [stated, implied]]) {
      const pieces = { allOf: [field(refer('A')), field(refer('B'))] };
      const form = { properties: { a: number }, allOf: [when('./a === 1', pieces)], $defs: { A: one, B: other } };
      const [shared, written] = readBoth(form, { a: 1, p: value });
      expect(shared).toEqual(written);
      expect(shared).toMatchObject({ type, value });
    }
  });
});
