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

it.each([false, true])('takes the node and the null of a field from the stated type beside a literal of another kind (overlay %s)', (overlay) => {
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
    expect(x.type).toBe('number');
    expect(x.jsonSchema).toHaveProperty('type', 'number');
    expect(x.value).toBeUndefined();
  });
  if (typeof result === 'string') throw new Error(result);
  expect(result.map(({ output }) => output)).toEqual([
    { mode: 0 }, { mode: 0 }, { mode: 1 }, { mode: 1 },
  ]);
});

it.each([
  // Inferred null: nobody wrote it, so its removal is not published either.
  { field: { enum: [1, 2] }, on: 'absent', off: 'absent' },
  { field: { properties: {} }, on: 'absent', off: 'absent' },
  // Written null: the key follows the applied types.
  { field: { properties: {}, nullable: true }, on: false, off: true },
  { field: { type: 'number', nullable: true }, on: false, off: true },
])(
  'publishes nullable for $field only where an author wrote null, and takes null from the node in both',
  ({ field, on, off }) => {
    const type = 'enum' in field || 'type' in field ? 'number' : 'object';
    const hints: unknown[] = [];
    const rows: boolean[] = [];
    const result = playForm(
      {
        name: 'written null',
        schema: {
          type: 'object',
          properties: {
            s: { type: 'number' },
            f: { ...field, allOf: [{ type, controls: { active: '/s === 1' } }] },
          },
        },
        initial: { s: 0 },
        steps: [{ set: ['s', 1] }, { set: ['s', 0] }],
      },
      undefined,
      (root) => {
        const f = root.find('/f')!;
        const schema = f.jsonSchema as Record<string, unknown>;
        hints.push('nullable' in schema ? schema.nullable : 'absent');
        rows.push(f.isNullable);
      },
    );
    if (typeof result === 'string') throw new Error(result);
    expect(hints).toEqual([off, on, off]);
    expect(rows).toEqual([true, false, true]);
  },
);

it.each([
  { type: ['number', 'null'] },
  { type: 'number', nullable: true },
])('takes null from $type while a type that applies has none in common with it', (field) => {
  const rows: unknown[] = [];
  playForm(
    {
      name: 'nothing in common',
      schema: {
        type: 'object',
        properties: {
          s: { type: 'number' },
          f: { ...field, allOf: [{ type: 'string', controls: { active: '/s === 1' } }] },
        },
      },
      initial: { s: 0, f: 3 },
      steps: [{ set: ['s', 1] }, { set: ['s', 0] }],
    },
    undefined,
    (root) => {
      const f = root.find('/f')!;
      const { type, nullable = Array.isArray(type) } = f.jsonSchema as Record<string, unknown>;
      rows.push([f.isNullable, nullable]);
    },
  );
  expect(rows).toEqual([[true, true], [false, false], [true, true]]);
});
