import { describe, expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { FieldNodeEventType } from '../structures/record';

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
const set = (root: FieldNode, path: string, value: unknown) =>
  root.find(path)!.setValue(value as never);
const readFields = (root: FieldNode, path = '') =>
  (root.find(path)!.jsonSchema as { properties: Record<string, Schema> })
    .properties;

/** Every object and every tuple shows the schema of each child that is there, as the same object. */
const expectAgreement = (node: FieldNode): void => {
  const { properties, prefixItems } = node.jsonSchema as {
    properties?: Record<string, Schema>;
    prefixItems?: readonly Schema[];
  };
  const children = (node.children ?? []) as readonly FieldNode[];
  if (node.type === 'object')
    expect(Object.keys(properties ?? {})).toEqual(
      children.map(({ name }) => name),
    );
  for (const child of children) {
    if (node.type === 'object')
      expect(properties![child.name]).toBe(child.jsonSchema);
    else if (Number(child.name) < (prefixItems?.length ?? 0))
      expect(prefixItems![Number(child.name)]).toBe(child.jsonSchema);
    expectAgreement(child);
  }
};

describe('a parent shows of a child what the child shows', () => {
  const D = {
    type: 'object',
    properties: { x: { ...number, title: 'D' }, y: string },
  };
  const FORMS: Readonly<Record<string, Schema>> = {
    'declared in two pieces': {
      properties: { on: number },
      allOf: [
        { properties: { x: { ...number, title: 'A' } } },
        { properties: { x: { minimum: 3 } } },
      ],
    },
    'brought by a reference beside other fields': {
      properties: {
        on: number,
        p: { $ref: '#/$defs/D', properties: { q: string } },
      },
      $defs: { D },
    },
    'changed by a piece of its own': {
      properties: {
        on: number,
        x: {
          ...number,
          title: 'A',
          allOf: [when('../on === 1', { title: 'B' })],
        },
      },
    },
    'closed by a condition': {
      properties: {
        on: number,
        p: {
          type: 'object',
          properties: { x: number, c: when('/on === 1', string) },
        },
      },
    },
    'at the place of a tuple': {
      properties: {
        on: number,
        t: {
          type: 'array',
          prefixItems: [
            { ...D, allOf: [when('./x === 1', { title: 'one' })] },
            string,
          ],
          items: number,
        },
      },
    },
    'under names that look like numbers': {
      properties: { b: string, 2: number, on: number, 1: string },
    },
  };
  it.each(Object.entries(FORMS))('%s', (_, schema) => {
    const root = open(schema, { on: 0, t: [{ x: 1 }] });
    expectAgreement(root);
    for (const on of [1, 0, 2]) {
      set(root, '/on', on);
      expectAgreement(root);
    }
    if (root.find('/t')) {
      set(root, '/t/0/x', 2);
      expectAgreement(root);
      (root.find('/t') as ArrayNode).push('b');
      expectAgreement(root);
      (root.find('/t') as ArrayNode).remove(0);
      expectAgreement(root);
    }
  });

  it('and has no entry for a closed child', () => {
    const root = open(FORMS['closed by a condition'], { on: 0 });
    expect(Object.keys(readFields(root, '/p'))).toEqual(['x']);
    set(root, '/on', 1);
    expect(Object.keys(readFields(root, '/p'))).toEqual(['x', 'c']);
  });
});

describe('what a parent shows is put together when somebody reads it', () => {
  const leaf = {
    ...number,
    title: 'A',
    allOf: [when('/on === 1', { title: 'B' })],
  };
  const open3 = () =>
    open(
      {
        properties: {
          on: number,
          v: number,
          left: { type: 'object', properties: { a: leaf, b: string } },
          right: { type: 'object', properties: { c: string } },
        },
      },
      { on: 0 },
    );

  it('as one object for two reads, and for a write that changes no schema', () => {
    const root = open3();
    const before = root.jsonSchema;
    expect(root.jsonSchema).toBe(before);
    set(root, '/v', 1);
    set(root, '/on', 2);
    expect(root.jsonSchema).toBe(before);
  });

  it('with the same object for every entry that did not change', () => {
    const root = open3();
    const before = readFields(root);
    const { a, b } = readFields(root, '/left');
    set(root, '/on', 1);
    const after = readFields(root);
    expect(after.left).not.toBe(before.left);
    expect(readFields(root, '/left').a).not.toBe(a);
    expect(readFields(root, '/left').b).toBe(b);
    for (const name of ['on', 'v', 'right'])
      expect(after[name]).toBe(before[name]);
  });

  it('as the same object when nothing below differs in the end', () => {
    const root = open3();
    const before = root.jsonSchema;
    root.batch(() => {
      set(root, '/on', 1);
    });
    set(root, '/on', 0);
    expect(root.jsonSchema).toBe(before);
  });

  it('and no `properties` where the field takes no object', () => {
    const properties = { x: number };
    const root = open({
      properties: {
        piece: { properties, allOf: [number] },
        beside: { type: 'number', properties },
        implied: { properties },
      },
    });
    expect(root.find('/piece')!.jsonSchema).not.toHaveProperty('properties');
    expect(root.find('/beside')!.jsonSchema).not.toHaveProperty('properties');
    expect(root.find('/implied')!.jsonSchema).toHaveProperty('properties.x', number);
  });

  it('and `properties` without a child where a declaration that applies writes it', () => {
    const root = open(
      {
        properties: {
          on: number,
          none: { type: 'object' },
          empty: { type: 'object', properties: {} },
          closed: { type: 'object', properties: { x: when('/on === 9', number) } },
          piece: { type: 'object', allOf: [when('/on === 1', { properties: { x: number } })] },
          later: {
            type: 'object',
            allOf: [when('/on === 1', { properties: { x: when('/on === 9', number) } })],
          },
          // Nothing chooses the branch, so it gives the child and none of its settings.
          branch: { type: 'object', anyOf: [{ properties: { x: when('/on === 1', number) } }] },
        },
      },
      { on: 0 },
    );
    const list = () =>
      ['none', 'empty', 'closed', 'piece', 'later', 'branch'].map((name) => {
        const fields = readFields(root, '/' + name) as Schema | undefined;
        return fields && Object.keys(fields);
      });
    expect(list()).toEqual([undefined, [], [], undefined, undefined, undefined]);
    set(root, '/on', 1);
    expect(list()).toEqual([undefined, [], [], ['x'], [], ['x']]);
    set(root, '/on', 0);
    expect(list()).toEqual([undefined, [], [], undefined, undefined, undefined]);
  });

  it('as the object from before once the settings of the parent come back', () => {
    const root = open(
      {
        properties: { on: number },
        allOf: [when('./on === 1', { title: 'B' })],
      },
      { on: 0 },
    );
    const before = root.jsonSchema;
    set(root, '/on', 1);
    const between = root.jsonSchema;
    expect(between).toHaveProperty('title', 'B');
    set(root, '/on', 0);
    expect(root.jsonSchema).toBe(before);
    set(root, '/on', 1);
    expect(root.jsonSchema).toBe(between);
  });

  it('and a change of a child sends no event of its parents', () => {
    const root = open3();
    const told: string[] = [];
    for (const path of ['', '/left', '/left/a'])
      root.find(path)!.subscribe(({ type }) => {
        if (type & FieldNodeEventType.UpdateJsonSchema) told.push(path);
      });
    set(root, '/on', 1);
    expect(told).toEqual(['/left/a']);
  });

  it.each([
    ['writes no field', { properties: {} }],
    ['writes a field', { properties: { y: number } }],
    ['writes no `properties`', {}],
  ])('also where the first child opens, in a parent that %s', (_, own) => {
    const root = open(
      {
        properties: {
          on: number,
          p: {
            type: 'object',
            ...own,
            allOf: [when('/on === 1', { properties: { x: number } })],
          },
        },
      },
      { on: 0 },
    );
    const told = vi.fn();
    root.find('/p')!.subscribe(({ type }) => {
      if (type & FieldNodeEventType.UpdateJsonSchema) told();
    });
    for (const on of [1, 0]) {
      set(root, '/on', on);
      expect('x' in (readFields(root, '/p') ?? {})).toBe(on === 1);
    }
    expect(told).not.toHaveBeenCalled();
  });

  it('also where a piece of the parent changes the child', () => {
    const root = open(
      {
        properties: {
          on: number,
          p: { type: 'object', properties: { x: number } },
        },
        allOf: [
          when('./on === 1', {
            properties: { p: { properties: { x: { title: 'B' } } } },
          }),
        ],
      },
      { on: 0 },
    );
    const told = vi.fn();
    root.find('/p')!.subscribe(({ type }) => {
      if (type & FieldNodeEventType.UpdateJsonSchema) told();
    });
    set(root, '/on', 1);
    expect(readFields(root, '/p').x).toHaveProperty('title', 'B');
    expect(told).not.toHaveBeenCalled();
  });

  it('and a field that left keeps what it showed', () => {
    const root = open(
      {
        properties: {
          on: number,
          p: when('/on === 0', {
            type: 'object',
            properties: { x: leaf },
          }),
        },
      },
      { on: 0 },
    );
    const gone = root.find('/p')!;
    const shown = gone.jsonSchema;
    set(root, '/on', 1);
    expect(root.find('/p')).toBeNull();
    expect(gone.jsonSchema).toBe(shown);
  });
});

describe('a list shows the fields of a row that is not there', () => {
  it('by the same rule as the row', () => {
    const row = {
      type: 'object',
      properties: {
        kind: { ...number, default: 1 },
        x: {
          ...string,
          allOf: [
            when('/on === 1', { title: 'on' }),
            when('../kind === 1', { description: 'one' }),
          ],
        },
        own: when('../kind === 1', string),
        out: when('/on === 1', string),
      },
      allOf: [{ properties: { x: { minLength: 2 } } }],
    };
    const root = open(
      { properties: { on: number, p: { type: 'array', items: row } } },
      { on: 0, p: [] },
    );
    const readRow = () =>
      (root.find('/p')!.jsonSchema as { items: { properties: Schema } }).items
        .properties;
    expect(Object.keys(readRow())).toEqual(['kind', 'x']);
    expect(readRow().x).toMatchObject({ ...string, minLength: 2 });
    expect(readRow().x).not.toHaveProperty('title');
    expect(readRow().x).not.toHaveProperty('description');
    set(root, '/on', 1);
    expect(Object.keys(readRow())).toEqual(['kind', 'x', 'out']);
    expect(readRow().x).toHaveProperty('title', 'on');
    (root.find('/p') as ArrayNode).push();
    expect(Object.keys(readFields(root, '/p/0'))).toEqual([
      'kind',
      'x',
      'own',
      'out',
    ]);
  });

  it('also below a row that is there, where a condition adds a field', () => {
    const rows = (properties: Schema) => ({
      type: 'array',
      items: { type: 'object', properties },
    });
    const tuple = (properties: Schema) => ({
      properties: {
        t: {
          type: 'array',
          prefixItems: [
            { type: 'object', properties: { x: rows(properties) } },
          ],
        },
      },
    });
    const root = open(
      {
        properties: { on: number },
        allOf: [tuple({ a: number }), when('./on === 1', tuple({ b: number }))],
      },
      { on: 0, t: [{}] },
    );
    const readNames = () =>
      Object.keys(
        (root.find('/t/0/x')!.jsonSchema as { items: { properties: Schema } })
          .items.properties,
      );
    expect(readNames()).toEqual(['a']);
    set(root, '/on', 1);
    expect(readNames()).toEqual(['a', 'b']);
  });

  it('and a definition that comes back to itself as it is written', () => {
    const N = {
      type: 'object',
      title: 'N',
      properties: {
        name: string,
        next: { $ref: '#/$defs/N' },
        rows: { type: 'array', items: { $ref: '#/$defs/N' } },
      },
    };
    const root = open({
      properties: { p: { type: 'array', items: { $ref: '#/$defs/N' } } },
      $defs: { N },
    });
    const { items } = root.find('/p')!.jsonSchema as {
      items: { properties: Record<string, Schema> };
    };
    expect(items).toHaveProperty('title', 'N');
    expect(items.properties.name).toEqual(string);
    expect(items.properties.rows).toHaveProperty('items', {
      $ref: '#/$defs/N',
    });
    expect(() => JSON.stringify(items)).not.toThrow();
  });
});
