import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('recreates both ownership trees when their container type changes', () => {
  const schema = {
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
  };
  const initial = play(schema, { array: false, v: { '0': 'kept' } });
  const property = initial.readings.get('/v/0');
  const switched = step(schema, initial.state, { path: '/array', value: true });
  const pushed = step(schema, switched.state, {
    kind: 'push',
    path: '/v',
    value: 7,
  });
  const item = pushed.readings.get('/v/0');
  expect(item).toMatchObject({ isLive: true, value: 7 });
  const objectAgain = step(schema, pushed.state, {
    path: '/array',
    value: false,
  });
  const revived = objectAgain.readings.get('/v/0');
  expect(revived).toMatchObject({ isLive: true, value: undefined });
  expect(revived?.instance).not.toBe(property?.instance);
  const arrayAgain = step(schema, objectAgain.state, {
    path: '/array',
    value: true,
  });
  expect(arrayAgain.readings.get('/v/0')?.isLive ?? false).toBe(false);
  expect(arrayAgain.readings.get('/v')?.value).toEqual([]);
  const detachedWrite = step(schema, arrayAgain.state, {
    kind: 'setHeld',
    instance: item?.instance ?? -1,
    value: 99,
  });
  expect(detachedWrite.warnings).toEqual(['detached-write']);
  expect(detachedWrite.readings.get('/v')?.value).toEqual([]);
});

it('loads the selected container from its snapshot and clears retained sources in the same reset scope', () => {
  const schema = {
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
  };
  const reset = play(
    schema,
    { array: true, v: [7] },
    { path: '/array', value: false },
    { path: '/v/0', value: 'edited' },
    { path: '/array', value: true },
    { kind: 'reset', path: '/v' },
  );
  expect(reset.readings.get('/v')?.value).toEqual([7]);
  const object = step(schema, reset.state, { path: '/array', value: false });
  expect(object.readings.get('/v')?.value).toEqual({});
  expect(object.readings.get('/v/0')).toMatchObject({
    isLive: true,
    value: undefined,
  });
});

it.each([
  { initial: { array: false, v: { x: 5 } }, path: '/v/x', value: 5, other: [] },
  { initial: { array: true, v: [7] }, path: '/v/0', value: 7, other: {} },
])(
  'discards the source at $path when its owner type changes',
  ({ initial, path, value, other }) => {
    const schema = {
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
    };
    const before = play(schema, initial);
    expect(before.readings.get(path)).toMatchObject({ isLive: true, value });
    const switched = step(schema, before.state, {
      path: '/array',
      value: !initial.array,
    });
    expect(switched.readings.get(path)?.isLive ?? false).toBe(false);
    expect(switched.readings.get('/v')?.value).toEqual(other);
    expect(switched.readings.get('/v')?.instance).not.toBe(
      before.readings.get('/v')?.instance,
    );
    const returned = step(schema, switched.state, {
      path: '/array',
      value: initial.array,
    });
    expect(returned.readings.get(path)?.value).toBeUndefined();
    expect(returned.readings.get(path)?.isLive ?? false).toBe(!initial.array);
  },
);

it('admits a nested array at the address of a replaced object', () => {
  const schema = {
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
  };
  const before = play(schema, { array: false, v: [[{ x: 5 }]] });
  expect(before.readings.get('/v/0/0/x')).toMatchObject({
    isLive: true,
    value: 5,
  });
  const switched = step(schema, before.state, { path: '/array', value: true });
  expect(switched.readings.get('/v/0/0/x')?.isLive ?? false).toBe(false);
  const returned = step(schema, switched.state, {
    path: '/array',
    value: false,
  });
  expect(returned.readings.get('/v/0/0/x')).toMatchObject({
    isLive: true,
    value: undefined,
  });
});

it('keeps a numeric object key distinct from an enclosing array position during selection', () => {
  const schema = {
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
            items: { type: 'object', properties: { '0': { type: 'number' } } },
          },
        },
      },
    ],
  };
  const before = play(schema, {
    object: false,
    array: true,
    inner: true,
    v: [{ '0': 5 }],
  });
  expect(before.readings.get('/v/0/0')).toMatchObject({
    isLive: true,
    value: 5,
  });
  const off = step(schema, before.state, { path: '/array', value: false });
  expect(off.readings.get('/v/0/0')?.isLive ?? false).toBe(false);
  const returned = step(schema, off.state, {
    kind: 'batch',
    writes: [
      { path: '/object', value: true },
      { path: '/inner', value: false },
      { path: '/object', value: false },
      { path: '/array', value: true },
    ],
  });
  expect(returned.readings.get('/v/0/0')?.isLive ?? false).toBe(false);
  expect(returned.readings.get('/v')?.value).toEqual([]);
});
