import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

type Schema = Record<string, any>;

const number = { type: 'number' };
const open = (schema: Schema, defaultValue: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', ...schema } as any,
    defaultValue: defaultValue as any,
  }) as FieldNode;

it('gives a handler the schemas that the nodes of its form show', () => {
  const told: Schema[] = [];
  const inject = (_: unknown, { jsonSchema, parentJSONSchema, rootJSONSchema }: Schema) => {
    told.push(structuredClone({ jsonSchema, parentJSONSchema, rootJSONSchema }));
    return undefined;
  };
  const D = {
    type: 'object',
    properties: { x: { type: 'number', title: 'X' }, 10: number },
    allOf: [{ controls: { active: './x === 2' }, properties: { more: number, x: { title: 'two' } } }],
  };
  const root = open(
    {
      properties: {
        on: number,
        t: { type: 'array', prefixItems: [D, { type: 'string', title: 'next' }] },
        o: {
          type: 'object',
          properties: { p: { $ref: '#/$defs/D', properties: { q: number }, controls: { inject } } },
        },
      },
      allOf: [{ controls: { active: './on === 1' }, properties: { late: number } }],
      $defs: { D },
    },
    { on: 0, t: [{ x: 2 }], o: { p: { x: 1 } } },
  );
  const strip = (schema: unknown) => JSON.parse(JSON.stringify(schema, (key, value) => (key === 'inject' ? undefined : value)));
  const steps: (() => void)[] = [
    () => root.find('/o/p/q')!.setValue(4 as never),
    () => root.find('/on')!.setValue(1 as never),
    () => root.find('/o/p/x')!.setValue(2 as never),
    () => root.find('/o/p/q')!.setValue(5 as never),
  ];
  for (const step of steps) {
    step();
    // The last call reads the form that no wave changed any more.
    const last = told.at(-1)!;
    if (step === steps[1]) continue;
    expect(strip(last)).toEqual(
      strip({
        jsonSchema: root.find('/o/p')!.jsonSchema,
        parentJSONSchema: root.find('/o')!.jsonSchema,
        rootJSONSchema: root.jsonSchema,
      }),
    );
    expect(Object.keys(last.jsonSchema.properties)).toEqual(Object.keys((root.find('/o/p')!.jsonSchema as Schema).properties));
  }
  // The fields of the target of a reference come first, with those of its pieces.
  expect(Object.keys(told.at(-1)!.jsonSchema.properties)).toEqual(['10', 'x', 'more', 'q']);
  expect(told.at(-1)!.rootJSONSchema.properties).toHaveProperty('late');
});

it('lists the children only for a handler that reads them, and while it runs', () => {
  let kept: Schema | undefined;
  const root = open(
    {
      properties: {
        o: {
          type: 'object',
          title: 'O',
          properties: { x: number },
          controls: { inject: (_: unknown, { jsonSchema }: Schema) => void (kept = jsonSchema) },
        },
      },
    },
    { o: { x: 1 } },
  );
  expect(typeof Object.getOwnPropertyDescriptor(kept!, 'properties')!.get).toBe('function');
  expect(kept).toHaveProperty('title', 'O');
  expect(kept!.properties).toBeUndefined();
  expect(root.find('/o')!.jsonSchema).toHaveProperty('properties.x', number);
});

it('gives a handler the children that are there in a recursion, and no `properties` of a null', () => {
  let told: Schema = {};
  const inject = (_: unknown, { rootJSONSchema }: Schema) => void (told = structuredClone(rootJSONSchema.properties.top));
  const N = {
    type: ['object', 'null'],
    properties: { v: number, next: { $ref: '#/$defs/N' } },
    allOf: [{ controls: { active: './v === 1' }, properties: { next: { properties: { w: number } } } }],
  };
  const nest = (levels: number): unknown => (levels ? { v: 1, next: nest(levels - 1) } : null);
  for (const levels of [1, 2, 3, 4]) {
    const root = open(
      { properties: { top: { $ref: '#/$defs/N' } }, allOf: [{ properties: { ask: { ...number, controls: { inject } } } }], $defs: { N } },
      { top: nest(levels) },
    );
    root.find('/ask')!.setValue(1 as never);
    let [read, node] = [told, root.find('/top')!];
    for (let level = 0; level < levels; level++) {
      expect(Object.keys(read.properties)).toEqual(node.children!.map(({ name }) => name));
      expect(read).toEqual(node.jsonSchema);
      [read, node] = [read.properties.next, node.find('./next')!];
    }
    expect(node.value).toBeNull();
    expect(read).toEqual(node.jsonSchema);
    expect('properties' in read).toBe('properties' in (node.jsonSchema as Schema));
  }
});

it('shows a handler every row of a tuple at its own place, beside a closed one', () => {
  let told: Schema = {};
  const inject = (_: unknown, { rootJSONSchema }: Schema) => void (told = structuredClone(rootJSONSchema.properties.t));
  const place = (title: string, more: Schema = {}) => ({ type: 'number', title, ...more });
  const root = open(
    {
      properties: {
        t: { type: 'array', prefixItems: [place('A', { controls: { active: false } }), place('B'), place('C')] },
        ask: { ...number, controls: { inject } },
      },
    },
    { t: [1, 2] },
  );
  root.find('/ask')!.setValue(1 as never);
  expect(told).toEqual(root.find('/t')!.jsonSchema);
  expect(told.prefixItems.map(({ title }: Schema) => title)).toEqual(['A', 'B', 'C']);
});

it('shows no `properties` of an object whose types leave null alone, to a handler and at the node', () => {
  const told: Schema[] = [];
  const inject = (_: unknown, { parentJSONSchema }: Schema) => {
    told.push(structuredClone(parentJSONSchema.properties.p));
    return undefined;
  };
  const root = open(
    {
      properties: {
        g: { ...number, controls: { inject } },
        p: {
          type: ['object', 'null'],
          properties: { x: number },
          allOf: [{ controls: { active: '/g === 1' }, type: ['number', 'null'] }],
        },
      },
    },
    { g: 0, p: null },
  );
  for (const [g, type, hasFields] of [
    [1, ['null'], false],
    [0, ['object', 'null'], true],
  ] as const) {
    root.find('/g')!.setValue(g as never);
    const shown = root.find('/p')!.jsonSchema as Schema;
    expect(shown.type).toEqual(type);
    expect('properties' in shown).toBe(hasFields);
    expect(told.at(-1)).toEqual(shown);
  }
});

it('gives a handler no children of a field that shows a value whole, in the wave in which its type comes back', () => {
  const told: Schema[] = [];
  const inject = (_: unknown, { parentValue, parentJSONSchema }: Schema) => {
    told.push(structuredClone({ value: parentValue.p, properties: parentJSONSchema.properties.p.properties }));
    return undefined;
  };
  const root = open(
    {
      properties: {
        g: { ...number, controls: { inject } },
        p: {
          properties: { x: { ...number, default: 9 } },
          allOf: [{ controls: { active: '/g === 1' }, type: 'null' }],
        },
      },
    },
    { g: 0, p: 6 },
  );
  root.find('/g')!.setValue(1 as never);
  root.find('/g')!.setValue(0 as never);
  expect(told.at(-1)).toEqual({ value: 6, properties: {} });
  expect(root.find('/p')!.jsonSchema).toHaveProperty('properties', {});
});

it('shows a handler the members of a virtual group and not the group', () => {
  let told: Schema = {};
  const inject = (_: unknown, { parentJSONSchema }: Schema) => void (told = structuredClone(parentJSONSchema.properties));
  const root = open(
    {
      properties: {
        o: {
          type: 'object',
          options: { virtual: { group: { fields: ['x', 'y'] } } },
          properties: { x: number, y: number, ask: { ...number, controls: { inject } } },
        },
      },
    },
    { o: { x: 1 } },
  );
  root.find('/o/ask')!.setValue(1 as never);
  expect(root.find('/o')!.children!.map(({ name }) => name)).toContain('group');
  expect(Object.keys(told)).toEqual(['x', 'y', 'ask']);
});
