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
      $defs: { X: { properties: { x: number } }, T: { items: number } },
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
});
