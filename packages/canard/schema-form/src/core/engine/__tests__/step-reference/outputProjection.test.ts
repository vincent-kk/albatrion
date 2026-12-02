import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

it('a typing selector reads the current formula result', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      a: { type: 'number' },
      p: {
        type: ['string', 'number'],
        controls: { derived: 'String(../a)' },
      },
      flag: { type: 'boolean' },
    },
    allOf: [
      {
        controls: { active: './p === "2"' },
        properties: {
          p: { type: 'number' },
          flag: { controls: { active: false } },
        },
      },
    ],
  };

  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { a: 2, flag: true },
  });
  expect(loaded.readings.get('')?.output).toEqual({ a: 2, p: 2, flag: true });
  expect(loaded.readings.get('/flag')?.isLive).toBe(true);
  const initial = step(schema, undefined, {
    kind: 'load',
    value: { a: 1, flag: true },
  });
  const written = step(schema, initial.state, { path: '/a', value: 2 });
  expect(written.readings.get('')?.output).toEqual({ a: 2, p: 2, flag: true });
});

it('trimming a position hides its output at the item path', () => {
  const schema = {
    type: 'object',
    properties: {
      arr: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        items: { type: 'string' },
      },
      hasBlankSlot: {
        type: 'boolean',
        controls: { active: '../arr/0 === ""' },
      },
    },
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { arr: [''], hasBlankSlot: true },
  });
  expect(result.readings.get('/hasBlankSlot')?.isLive).toBe(false);
  expect(result.readings.get('/arr/0')?.output).toBeUndefined();
  expect(result.readings.get('')?.output).toEqual({});

  const derivedSuffix = {
    type: 'object',
    properties: {
      ...schema.properties,
      arr: {
        ...schema.properties.arr,
        items: {
          type: ['object', 'string'],
          properties: { marker: { type: 'number' } },
          controls: {
            derived:
              './marker === 1 || ./marker === undefined ? "" : undefined',
          },
        },
      },
    },
  };
  const baseline = step(derivedSuffix, undefined, {
    kind: 'load',
    value: { arr: [], hasBlankSlot: true },
  });
  for (const schedule of [0, 10, 12, 13, 15]) {
    const settled = step(
      derivedSuffix,
      baseline.state,
      { path: '/arr', value: ['', { marker: 1 }] },
      {},
      schedule,
    );
    expect(settled.error).toBeUndefined();
    expect(settled.readings.get('')?.output).toEqual({});
  }
});

it('an absent item reads null at its own path and reloads equally', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      arr: {
        type: 'array',
        items: { type: 'string', nullable: true },
      },
      notNull: {
        type: 'boolean',
        controls: { active: '../arr/0 !== null' },
      },
    },
  };
  const loaded = step(schema, undefined, {
    kind: 'load',
    value: { arr: [], notNull: true },
  });
  const result = step(schema, loaded.state, {
    kind: 'push',
    path: '/arr',
    value: undefined,
  });
  const output = result.readings.get('')?.output;
  expect(result.readings.get('/arr/0')?.output).toBeNull();
  expect(output).toEqual({ arr: [null] });
  const reloaded = step(schema, undefined, { kind: 'load', value: output });
  expect(reloaded.readings.get('')?.output).toEqual(output);
});

it('hidden raw inputs are absent and derived overrides are interpreted', () => {
  const hiddenTypedSchema: Schema = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      p: {
        type: ['string', 'number'],
        controls: { active: '../on === true' },
      },
      witness: { type: 'string' },
    },
    allOf: [
      {
        controls: { active: './p === "2"' },
        properties: {
          p: { type: 'number' },
          witness: { controls: { active: false } },
        },
      },
    ],
  };
  const sHidden = step(hiddenTypedSchema, undefined, {
    kind: 'load',
    value: { on: false, p: '2', witness: 'VISIBLE' },
  });
  expect(sHidden.readings.get('')?.output).toEqual({
    on: false,
    witness: 'VISIBLE',
  });

  const derivedUnionSchema: Schema = {
    type: 'object',
    properties: {
      numMode: { type: 'boolean' },
      base: { type: ['string', 'number'] },
      p: {
        type: ['string', 'number'],
        controls: { derived: '../base' },
      },
    },
    allOf: [
      {
        controls: { active: './numMode === true' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const d0 = step(derivedUnionSchema, undefined, {
    kind: 'load',
    value: { numMode: false, base: '10' },
  });
  const d1 = step(derivedUnionSchema, d0.state, { path: '/p', value: '99' });
  const d2 = step(derivedUnionSchema, d1.state, {
    path: '/numMode',
    value: true,
  });
  expect(d2.readings.get('/p')?.types).toEqual(['number']);
  expect(d2.readings.get('/p')?.output).toBe(99);
  expect(d2.readings.get('/p')?.keptSource).toBe('99');
});

it('omits empty strings by default and keeps an empty value when requested', () => {
  const text = { type: 'string' };
  const output = (schema: Schema, value: unknown) =>
    play(schema, value).readings.get('')?.output;
  expect(
    output(
      {
        type: 'object',
        properties: { text, n: { ...text, nullable: true } },
      },
      { text: '', n: '' },
    ),
  ).toEqual({});
  expect(
    output(
      { type: 'object', properties: { arr: { items: text } } },
      { arr: [''] },
    ),
  ).toEqual({ arr: [null] });
  expect(
    output(
      {
        type: 'array',
        items: { properties: { name: text } },
        options: { omitTrailingEmpty: true },
      },
      [{ name: 'a' }, { name: '' }],
    ),
  ).toEqual([{ name: 'a' }]);
  expect(
    output(
      {
        type: 'object',
        properties: { text: { ...text, options: { omitEmpty: false } } },
      },
      { text: '' },
    ),
  ).toEqual({ text: '' });
});
