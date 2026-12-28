import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

it.each([
  { field: { properties: {} }, type: 'object' },
  { field: { items: { type: 'number' } }, type: 'array' },
  { field: { prefixItems: [{ type: 'number' }] }, type: 'array' },
  { field: { const: 1 }, type: 'number' },
  { field: { enum: [1, 2] }, type: 'number' },
])('keeps the inferred $type hint without authoring nullable for $field', ({ field, type }) => {
  const hints: unknown[] = [];
  const result = playForm({
    name: 'implicit null',
    schema: { type: 'object', properties: { f: field } },
    initial: { f: null },
    steps: [{ set: ['f', null] }],
  }, undefined, (root) => {
    const f = root.find('/f')!;
    expect(f.isNullable).toBe(true);
    expect(f.jsonSchema).toEqual({ ...field, type });
    expect(f.jsonSchema).not.toHaveProperty('nullable');
    hints.push(f.jsonSchema);
  });
  expect(result).toHaveLength(2);
  expect(hints[1]).toBe(hints[0]);
});

it.each([false, true])('excludes null on the first row of a literal conflict (overlay %s)', (overlay) => {
  const result = playForm({
    name: 'literal conflict',
    schema: {
      type: 'object',
      properties: { mode: { type: 'number' }, x: { const: 'a', enum: [] } },
      allOf: [
        { properties: { x: { type: 'number' } } },
        ...(overlay ? [{ controls: { active: './mode === 1' }, properties: { x: { title: 'Overlay' } } }] : []),
      ],
    },
    initial: { mode: 0, x: null },
    steps: [{ set: ['x', null] }, { set: ['mode', 1] }, { set: ['x', null] }],
  }, undefined, (root) => {
    const x = root.find('/x')!;
    expect(x.isNullable).toBe(false);
    expect(x.jsonSchema).not.toHaveProperty('nullable');
    expect(x.jsonSchema).toHaveProperty('type', 'string');
    expect(x.value).toBeUndefined();
  });
  if (typeof result === 'string') throw new Error(result);
  expect(result.map(({ output }) => output)).toEqual([
    { mode: 0 }, { mode: 0 }, { mode: 1 }, { mode: 1 },
  ]);
});
