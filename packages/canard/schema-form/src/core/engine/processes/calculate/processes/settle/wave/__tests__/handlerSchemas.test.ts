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
