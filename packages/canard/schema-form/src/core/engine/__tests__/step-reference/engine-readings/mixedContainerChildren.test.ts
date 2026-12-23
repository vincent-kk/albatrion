import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { isArrayNode } from '@/schema-form/core/surface';

it('renews the live child when another container occupied its address', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: { array: { type: 'boolean' } },
        allOf: [
          {
            controls: { active: '!./array' },
            properties: {
              v: { type: 'object', properties: { '0': { type: 'string' } } },
            },
          },
          {
            controls: { active: './array' },
            properties: { v: { type: 'array', items: { type: 'number' } } },
          },
        ],
      },
    },
    { array: false, v: { '0': 'kept' } },
  );
  const property = root.find('/v/0');
  expect(property?.value).toBe('kept');
  root.find('/array')?.setValue(true);
  const array = root.find('/v');
  if (!isArrayNode(array)) throw new Error('expected array');
  array.push(7);
  const item = root.find('/v/0');
  expect(item?.value).toBe(7);
  root.find('/array')?.setValue(false);
  expect(root.find('/v/0')?.value).toBeUndefined();
  expect(root.find('/v/0')).not.toBe(property);
  root.find('/array')?.setValue(true);
  // The array kept its source while the object stood at its address, so the position returns as a new field.
  expect(root.find('/v/0')?.value).toBe(7);
  expect(root.find('/v/0')).not.toBe(item);
});

it.each([
  { initial: { array: false, v: { x: 5 } }, path: '/v/x', value: 5, other: [] },
  { initial: { array: true, v: [7] }, path: '/v/0', value: 7, other: {} },
])(
  'keeps the source of the child at $path while another container stands there',
  ({ initial, path, value, other }) => {
    const { root } = startSceneRun(
      {
        schema: {
          type: 'object',
          properties: { array: { type: 'boolean' } },
          allOf: [
            {
              controls: { active: '!./array' },
              properties: {
                v: { type: 'object', properties: { x: { type: 'number' } } },
              },
            },
            {
              controls: { active: './array' },
              properties: { v: { type: 'array', items: { type: 'number' } } },
            },
          ],
        },
      },
      initial,
    );
    expect(root.find(path)?.value).toBe(value);
    root.find('/array')?.setValue(!initial.array);
    expect(root.find(path)).toBeNull();
    expect(root.find('/v')?.value).toEqual(other);
    root.find('/array')?.setValue(initial.array);
    expect(root.find(path)?.value).toBe(value);
  },
);

it('admits a nested array at the address of a replaced object', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          array: { type: 'boolean' },
          v: {
            type: 'array',
            items: {
              type: 'array',
              allOf: [
                {
                  controls: { active: '#/array === false' },
                  items: {
                    type: 'object',
                    properties: { x: { type: 'number' } },
                  },
                },
                {
                  controls: { active: '#/array === true' },
                  items: { type: 'array', items: { type: 'number' } },
                },
              ],
            },
          },
        },
      },
    },
    { array: false, v: [[{ x: 5 }]] },
  );
  expect(root.find('/v/0/0/x')?.value).toBe(5);
  root.find('/array')?.setValue(true);
  expect(root.find('/v/0/0/x')).toBeNull();
  root.find('/array')?.setValue(false);
  expect(root.find('/v/0/0/0')).toBeNull();
  expect(root.find('/v/0/0/x')?.value).toBe(5);
});

it('keeps a numeric object key distinct from an enclosing array position during selection', () => {
  const { root } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          object: { type: 'boolean' },
          array: { type: 'boolean' },
          inner: { type: 'boolean' },
        },
        allOf: [
          {
            controls: { active: './object' },
            properties: {
              v: {
                type: 'object',
                allOf: [
                  {
                    controls: { active: '../inner' },
                    properties: {
                      '0': { type: 'array', items: { type: 'number' } },
                    },
                  },
                ],
              },
            },
          },
          {
            controls: { active: './array' },
            properties: {
              v: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: { '0': { type: 'number' } },
                },
              },
            },
          },
        ],
      },
    },
    { object: false, array: true, inner: true, v: [{ '0': 5 }] },
  );
  expect(root.find('/v/0/0')?.value).toBe(5);
  root.find('/array')?.setValue(false);
  expect(root.find('/v/0/0')).toBeNull();
  root.find('/object')?.setValue(true);
  root.find('/inner')?.setValue(false);
  root.find('/object')?.setValue(false);
  root.find('/array')?.setValue(true);
  expect(root.find('/v/0/0')?.value).toBe(5);
});
