import { describe, expect, it } from 'vitest';

import type { BlueprintCacheEntry, BlueprintSchema } from '../../../structures/blueprint';
import { blueprint } from '../compile';

const number = { type: 'number' } as const;

/** Freeze every object of a schema, so that a write to it throws. */
const freeze = <Value>(value: Value): Value => {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return value;
  Object.freeze(value);
  Object.values(value).forEach(freeze);
  return value;
};

/** The schema a blueprint keeps, read without its declared type. */
const read = (schema: object): any => blueprint(schema as BlueprintSchema).schema;

describe('the root a blueprint keeps', () => {
  it('is the authored object when no setting is undefined', () => {
    const authored = {
      type: 'object',
      properties: { a: { ...number, default: 2 } },
      'x-extra': { note: undefined },
    };
    expect(read(authored)).toBe(authored);
  });

  it('copies only the objects that lead to an undefined setting', () => {
    const kept = { type: 'object', properties: { deep: number } };
    const value = { a: undefined };
    const authored = freeze({
      type: 'object',
      properties: {
        kept,
        left: { type: 'object', default: value, title: undefined, controls: { visible: undefined, active: true } },
      },
      allOf: [{ title: 'x' }, { properties: { left: { options: undefined } } }],
    });
    const root = read(authored);
    expect(root).toStrictEqual({
      type: 'object',
      properties: {
        kept,
        left: { type: 'object', default: { a: undefined }, controls: { active: true } },
      },
      allOf: [{ title: 'x' }, { properties: { left: {} } }],
    });
    expect(root.properties.kept).toBe(kept);
    expect(root.properties.left.default).toBe(value);
    expect(root.allOf[0]).toBe(authored.allOf[0]);
  });

  it('keeps one copy of an object that several keys share', () => {
    const shared = { ...number, title: undefined };
    const root = read({ type: 'object', properties: { a: shared, b: shared }, $defs: { shared } });
    expect(root.properties.a).toStrictEqual(number);
    expect(root.properties.b).toBe(root.properties.a);
    expect(root.$defs.shared).toBe(root.properties.a);
  });

  it('closes a cycle on the copy', () => {
    const authored: Record<string, any> = {
      type: 'object',
      properties: { a: number, list: { $ref: '#/$defs/list' } },
      $defs: { list: { type: 'array', title: undefined } },
    };
    authored.$defs.list.items = authored;
    const root = read(authored);
    expect(root).not.toBe(authored);
    expect(root.$defs.list.items).toBe(root);
    expect('title' in root.$defs.list).toBe(false);
  });

  it('reaches an undefined setting at any depth of a definition no field uses', () => {
    let deep: object = { ...number, title: undefined };
    for (let depth = 0; depth < 20_000; depth++) deep = { $defs: { deep } };
    let kept = read({ type: 'object', $defs: { deep } });
    for (let depth = 0; depth < 20_001; depth++) kept = kept.$defs.deep;
    expect(kept).toStrictEqual(number);
  });

  it('keeps the order of the keys, a key named __proto__ and the prototype', () => {
    class Authored {
      readonly type = 'object';
      readonly title = undefined;
      readonly properties = JSON.parse('{"b":{"type":"number"},"__proto__":{"type":"string"},"a":{"type":"number"}}');
    }
    const authored = new Authored();
    authored.properties.b.title = undefined;
    const root = read(authored);
    expect(root).toBeInstanceOf(Authored);
    expect(Object.keys(root)).toEqual(['type', 'properties']);
    expect(Object.keys(root.properties)).toEqual(['b', '__proto__', 'a']);
  });

  it('is one object for every blueprint of one authored root', () => {
    const cache = new WeakMap<object, BlueprintCacheEntry[]>();
    const authored = { ...number, title: undefined } as BlueprintSchema;
    const first = blueprint(authored, { cache });
    const second = blueprint(authored, { cache, isTerminal: () => true });
    expect(second).not.toBe(first);
    expect(second.schema).toBe(first.schema);
    expect(blueprint(authored, { cache })).toBe(first);
  });
});

it('reads a $ref target outside the schema keywords without its undefined settings, and as one object', () => {
  const target = { ...number, title: undefined, 'x-extra': { note: undefined } };
  const { root } = blueprint({
    type: 'object',
    components: { schemas: { target } },
    properties: {
      a: { $ref: '#/components/schemas/target' },
      b: { $ref: '#/components/schemas/target', title: 'b' },
    },
  } as BlueprintSchema);
  const targets = root.childEntries
    .flatMap(({ node }) => node.declarations)
    .filter(({ schemaPath }) => schemaPath === '#/components/schemas/target')
    .map(({ schema }) => schema);
  expect(targets).toHaveLength(2);
  expect(targets[0]).toStrictEqual({ ...number, 'x-extra': { note: undefined } });
  expect(targets[1]).toBe(targets[0]);
});

it('leaves out an undefined setting of an object that such a target shares with the root', () => {
  const shared = { ...number, title: undefined };
  const { root } = blueprint({
    type: 'object',
    components: { target: { type: 'object', properties: { inner: shared } } },
    properties: { a: shared, b: { $ref: '#/components/target' } },
  } as BlueprintSchema);
  const inner = root.childEntries[1].node.childEntries[0].node.declarations[0].schema;
  expect(inner).toStrictEqual(number);
  expect(inner).toBe(root.childEntries[0].node.declarations[0].schema);
});
