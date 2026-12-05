import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';
import type { Schema } from './types';

it('types its directly read source while using typed readings at other paths', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'] },
      toggle: { type: 'boolean' },
      receipt: {
        type: 'string',
        controls: { active: 'typeof ../p === "number"' },
      },
    },
    allOf: [
      {
        controls: { active: 'typeof ./p === "string" && ./toggle === true' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { p: '2', toggle: 'true', receipt: 'visible' },
  });
  expect(result.error).toBeUndefined();
  expect(result.readings.get('/p')).toMatchObject({
    keptSource: '2',
    output: 2,
    types: ['number'],
  });
  expect(result.readings.get('/receipt')?.output).toBe('visible');
});

it.each([undefined, false])(
  'types its own empty string with omitEmpty %s',
  (omitEmpty) => {
    const schema: Schema = {
      type: 'object',
      properties: { p: { type: ['string', 'number'], options: { omitEmpty } } },
      allOf: [
        {
          controls: { active: 'typeof ./p === "string"' },
          properties: { p: { type: 'number' } },
        },
      ],
    };
    const result = play(schema, { p: '' });

    expect(result.error).toBeUndefined();
    expect(result.readings.get('/p')).toMatchObject({
      types: ['number'],
      keptSource: '',
      value: undefined,
    });
    expect(result.readings.get('')?.output).toEqual({});
  },
);

it('types a container from its own source before composing children', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      box: {
        type: ['object', 'string'],
        properties: { child: { type: 'number' } },
      },
    },
    allOf: [
      {
        controls: {
          active: './box !== undefined && (./box).child === undefined',
        },
        properties: { box: { type: 'object' } },
      },
    ],
  };
  const result = play(schema, { box: { child: 3 } });

  expect(result.error).toBeUndefined();
  expect(result.readings.get('/box')?.types).toEqual(['object']);
  expect(result.readings.get('')?.output).toEqual({ box: { child: 3 } });
});

it.each(['p', 'flag'] as const)(
  'narrows its own target while another target stays inactive with %s declared first',
  (first) => {
    const p: Schema = { type: 'number' };
    const flag: Schema = { type: 'boolean' };
    const schema: Schema = {
      type: 'object',
      properties: { p: { type: ['string', 'number'] } },
      allOf: [
        {
          controls: { active: './p === "bad"' },
          properties: first === 'p' ? { p, flag } : { flag, p },
        },
      ],
    };
    const result = play(schema, { p: 'bad' });

    expect(result.error).toBeUndefined();
    expect(result.readings.get('/p')).toMatchObject({
      isLive: true,
      types: ['number'],
      value: undefined,
      keptSource: 'bad',
    });
    expect(result.readings.get('/flag')?.isLive).toBe(false);
    expect(result.readings.get('')?.output).toEqual({});
  },
);

it('types from absence while its target is inactive', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      open: { type: 'boolean' },
      p: {
        type: ['string', 'number'],
        controls: { active: '../open === true' },
      },
    },
    allOf: [
      {
        controls: { active: 'typeof ./p === "string"' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const live = play(schema, { open: true, p: 'word' });
  const hidden = step(schema, live.state, { path: '/open', value: false });

  expect(live.readings.get('/p')).toMatchObject({
    types: ['number'],
    value: undefined,
  });
  expect(hidden.error).toBeUndefined();
  expect(hidden.readings.get('/p')).toMatchObject({
    isLive: false,
    output: undefined,
    keptSource: 'word',
  });
  expect(hidden.readings.get('')?.output).toEqual({ open: false });
});

it('keeps the typed read of the target through its ancestor object', () => {
  const schema: Schema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        properties: { p: { type: ['string', 'number'] } },
        allOf: [
          {
            controls: { active: 'typeof (../box)?.p === "string"' },
            properties: { p: { type: 'number' } },
          },
        ],
      },
    },
  };
  const result = step(schema, undefined, {
    kind: 'load',
    value: { box: { p: '2' } },
  });
  expect(result.error?.kind).toBe('solve');
});

it('can change the output when a fresh load loses the stored union source', () => {
  const schema: Schema = {
    type: 'object',
    properties: { p: { type: ['string', 'number'] } },
    allOf: [
      {
        if: { properties: { p: { const: '2' } } },
        then: { properties: { p: { type: 'number' } } },
        else: { properties: { p: { type: 'string' } } },
      },
    ],
  };
  const live = step(schema, undefined, { kind: 'load', value: { p: '2' } });
  const reload = step(schema, undefined, {
    kind: 'load',
    value: live.readings.get('')?.output,
  });
  const restored = step(schema, undefined, {
    kind: 'load',
    value: { p: live.readings.get('/p')?.keptSource },
  });
  expect([live.error, reload.error, restored.error]).toEqual([
    undefined,
    undefined,
    undefined,
  ]);
  expect(live.readings.get('/p')?.output).toBe(2);
  expect(reload.readings.get('/p')?.output).toBe('2');
  expect(restored.readings.get('/p')?.output).toBe(2);
});
