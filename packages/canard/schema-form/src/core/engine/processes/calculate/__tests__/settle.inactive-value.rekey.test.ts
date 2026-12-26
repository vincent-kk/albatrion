import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

it('lists a field that moves as it leaves at its new address', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            note: {
              type: 'string',
              controls: { active: '../../0/on === true' },
            },
          },
        },
      },
    },
  });
  root.setValue({
    rows: [
      { on: true, note: 'n0' },
      { on: false, note: 'n1' },
    ],
  });
  const moved = root.find('/rows/1/note')!;
  const rows = root.find('/rows')!;
  if (rows.type !== 'array') throw new Error('Expected array');
  rows.remove(0);
  expect(moved.path).toBe('/rows/0/note');
  expect(root.inactiveValues).toEqual([{ path: '/rows/0/note', value: 'n1' }]);
});

it('lists each moved item once when multiple moved items occupy old addresses', () => {
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            on: { type: 'boolean' },
            note: {
              type: 'string',
              controls: { active: '../../0/on === true' },
            },
          },
          allOf: [{ controls: { active: './on' }, title: 'enabled item' }],
        },
      },
    },
  });
  root.setValue({
    rows: [
      { on: true, note: 'n0' },
      { on: false, note: 'n1' },
      { on: true, note: 'n2' },
    ],
  });
  const rows = root.find('/rows')!;
  if (rows.type !== 'array') throw new Error('Expected array');
  rows.remove(0);
  expect(root.inactiveValues).toEqual([
    { path: '/rows/0/note', value: 'n1' },
    { path: '/rows/1/note', value: 'n2' },
  ]);
});
