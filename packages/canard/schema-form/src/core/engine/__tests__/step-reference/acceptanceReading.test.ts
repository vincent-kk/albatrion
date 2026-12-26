import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

/** Type gate that uses the source at its own target. */
const selfTyping: Schema = {
  type: 'object',
  properties: { p: { type: ['string', 'number'] } },
  allOf: [
    {
      controls: { active: 'typeof ./p === "string"' },
      properties: { p: { type: 'number' } },
    },
  ],
};

it('keeps a rejected number source from a load', () => {
  const result = play(
    { type: 'object', properties: { n: { type: 'number' } } },
    { n: 'SAVE10' },
  );

  expect(result.readings.get('/n')).toMatchObject({
    value: undefined,
    output: undefined,
    keptSource: 'SAVE10',
  });
  expect(result.readings.get('')?.output).toEqual({});
});

it('keeps a rejected number source from a caller write', () => {
  const result = play(
    { type: 'object', properties: { n: { type: 'number' } } },
    { n: 5 },
    { path: '/n', value: 'SAVE10' },
  );

  expect(result.readings.get('/n')).toMatchObject({
    value: undefined,
    output: undefined,
    keptSource: 'SAVE10',
  });
  expect(result.readings.get('')?.output).toEqual({});
});

it('reads a numeric string without replacing it', () => {
  const result = play(
    { type: 'object', properties: { n: { type: 'number' } } },
    { n: '3' },
  );

  expect(result.readings.get('/n')).toMatchObject({
    value: 3,
    output: 3,
    keptSource: '3',
  });
});

it('reads a finite fraction at an integer field', () => {
  const result = play(
    { type: 'object', properties: { n: { type: 'integer' } } },
    { n: 1.5 },
  );

  expect(result.readings.get('/n')?.value).toBe(1.5);
  expect(result.readings.get('')?.output).toEqual({ n: 1.5 });
});

it('reads null only at fields that allow it', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        n: { type: 'number' },
        nullable: { type: 'number', nullable: true },
      },
    },
    { n: null, nullable: null },
  );

  expect(result.readings.get('/n')?.value).toBeUndefined();
  expect(result.readings.get('/nullable')?.value).toBeNull();
  expect(result.readings.get('')?.output).toEqual({ nullable: null });
});

it('infers object acceptance for a field with declared properties', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        box: { properties: { n: { type: JSON_VALUE_TYPES, default: 3 } } },
      },
    },
    { box: null },
  );

  expect(result.readings.get('/box')?.types).toEqual(['object']);
  expect(result.readings.get('/box/n')?.isLive).toBe(true);
  expect(result.readings.get('')?.output).toEqual({ box: { n: 3 } });
});

it('reads NaN as absent at a number field', () => {
  const result = play(
    { type: 'object', properties: { n: { type: 'number' } } },
    { n: NaN },
  );

  expect(result.readings.get('/n')?.value).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({});
});

it('reads an object as absent at a string field', () => {
  const result = play(
    { type: 'object', properties: { s: { type: 'string' } } },
    { s: { x: 1 } },
  );

  expect(result.readings.get('/s')?.value).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({});
});

it('opens the children of a rejected object source and replaces it on a child write', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      box: { type: 'object', properties: { child: { type: 'number' } } },
    },
  };
  const load = play(schema, { box: 'wrong shape' });
  const write = step(schema, load.state, { path: '/box/child', value: 4 });

  expect(load.readings.get('/box/child')?.isLive).toBe(true);
  expect(load.readings.get('/box')).toMatchObject({
    value: {},
    keptSource: 'wrong shape',
  });
  expect(load.readings.get('')?.output).toEqual({});
  expect(write.readings.get('')?.output).toEqual({ box: { child: 4 } });
  expect(write.readings.get('/box')?.keptSource).toEqual({});
});

it('opens the declared positions of a rejected array source', () => {
  const result = play(
    {
      type: 'object',
      properties: {
        pair: {
          type: 'array',
          prefixItems: [{ type: 'number' }],
          options: { omitEmpty: false },
        },
      },
    },
    { pair: { 0: 4 } },
  );

  expect(result.readings.get('/pair/0')).toMatchObject({
    isLive: true,
    value: undefined,
  });
  expect(result.readings.get('')?.output).toEqual({ pair: [] });
});

it('reads a Date at an object field without children', () => {
  const date = new Date(0);
  const result = play(
    { type: 'object', properties: { d: { type: 'object' } } },
    { d: date },
  );

  expect(result.readings.get('/d')?.value).toBe(date);
  expect(result.readings.get('')?.output).toEqual({ d: date });
});

it('keeps admitted non-plain objects and null whole at object branches', () => {
  const date = new Date(0);
  const instance = new (class {
    child = 7;
  })();
  const branch: Schema = {
    type: ['object', 'null'],
    properties: { child: { type: 'number' } },
  };
  const result = play(
    {
      type: 'object',
      properties: {
        date: branch,
        instance: branch,
        empty: branch,
        toggle: { type: 'boolean' },
      },
    },
    { date, instance, empty: null, toggle: false },
    { path: '/toggle', value: true },
  );

  expect(result.readings.get('/date')?.value).toBe(date);
  expect(result.readings.get('/instance')?.value).toBe(instance);
  expect(result.readings.get('/empty')?.value).toBeNull();
  expect(result.readings.get('/date/child')?.isLive).toBe(false);
  expect(result.readings.get('/instance/child')?.isLive).toBe(false);
  expect(result.readings.get('/empty/child')?.isLive).toBe(false);
  expect(result.readings.get('')?.output).toEqual({
    date,
    instance,
    empty: null,
    toggle: true,
  });
});

it('recovers a stored word when a union widens again', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      narrow: { type: 'boolean' },
    },
    allOf: [
      {
        controls: { active: './narrow === true' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const load = play(schema, { p: 'word', narrow: false });
  const narrow = step(schema, load.state, { path: '/narrow', value: true });
  const widen = step(schema, narrow.state, { path: '/narrow', value: false });

  expect(load.readings.get('/p')?.output).toBe('word');
  expect(narrow.readings.get('/p')).toMatchObject({
    output: undefined,
    keptSource: 'word',
  });
  expect(widen.readings.get('/p')?.output).toBe('word');
});

it('reads text before trying a boolean conversion', () => {
  const result = play(
    { type: 'object', properties: { p: { type: ['string', 'boolean'] } } },
    { p: 1 },
  );

  expect(result.readings.get('/p')).toMatchObject({
    value: '1',
    keptSource: 1,
  });
  expect(result.readings.get('')?.output).toEqual({ p: '1' });
});

it('settles a direct type gate whose narrowing removes the word from output', () => {
  const result = play(selfTyping, { p: 'word' });

  expect(result.error).toBeUndefined();
  expect(result.readings.get('/p')).toMatchObject({
    isLive: true,
    types: ['number'],
    value: undefined,
    keptSource: 'word',
  });
  expect(result.readings.get('')?.output).toEqual({});
});
