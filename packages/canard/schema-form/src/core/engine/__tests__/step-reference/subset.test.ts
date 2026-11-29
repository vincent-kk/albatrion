import { expect, it } from 'vitest';

import { OutsideReferenceError } from './OutsideReferenceError';
import { play } from './play';
import { step } from './step';

it.each(['$ref', 'discriminator', 'virtual', 'context', 'reset'])(
  'rejects the schema keyword %s by name',
  (keyword) => {
    const run = () => play({ properties: { p: { [keyword]: [] } } }, {});
    expect(run).toThrow(OutsideReferenceError);
    expect(run).toThrow('Outside the reference: ' + keyword);
  },
);

it.each(['oneOf', 'anyOf'])(
  'accepts an empty %s declaration list beside a field type',
  (keyword) => {
    const result = play(
      {
        type: 'object',
        properties: { p: { type: 'string', [keyword]: [] } },
      },
      { p: 'stored' },
    );
    expect(result.readings.get('/p')?.output).toBe('stored');
  },
);

it('ignores field validation and leaves an unavailable condition inactive', () => {
  const schema = {
    required: ['missing'],
    properties: { p: { type: 'number', minimum: 5 } },
  };
  expect(play(schema, { p: 2 }).readings.get('')?.output).toEqual({ p: 2 });
  const when = {
    ...schema,
    allOf: [
      {
        if: { properties: { p: { minimum: 5 } } },
        then: { properties: { q: { default: 1 } } },
      },
    ],
  };
  expect(play(when, { p: 2 }).readings.get('/q')?.isLive).toBe(false);
});

it('rejects controls.unsetValue by name', () => {
  expect(() => play({ controls: { unsetValue: 'true' } }, {})).toThrow(
    new OutsideReferenceError('unsetValue'),
  );
});

it('checks nested if predicates and else branches on solved output', () => {
  const schema = {
    properties: {
      box: { properties: { kind: { default: 'pro' } } },
      p: { type: ['number', 'string'] },
    },
    allOf: [
      {
        if: {
          properties: {
            box: {
              properties: { kind: { enum: ['pro', 'premium'] } },
              required: ['kind'],
            },
          },
          required: ['box'],
        },
        then: { properties: { p: { type: 'number' } } },
        else: { properties: { p: { type: 'string' } } },
      },
    ],
  };
  const loaded = play(schema, { p: '42' });
  expect(loaded.readings.get('/p')).toMatchObject({
    keptSource: '42',
    output: 42,
  });
  const changed = step(schema, loaded.state, {
    path: '/box/kind',
    value: 'free',
  });
  expect(changed.readings.get('/p')).toMatchObject({
    keptSource: '42',
    output: '42',
  });
});

it('accepts a gate authored before the structure it overlays', () => {
  const schema = {
    allOf: [
      {
        controls: { active: './lock' },
        properties: {
          n: { controls: { injectTo: 'v => ({"../out": "gate"})' } },
        },
      },
    ],
    properties: {
      lock: {},
      n: {},
      m: { controls: { injectTo: 'v => ({"../out": "base"})' } },
      out: {},
    },
  };
  const result = play(
    schema,
    { lock: false, n: 1, m: 0 },
    {
      kind: 'batch',
      writes: [
        { path: '/lock', value: true },
        { path: '/m', value: 2 },
      ],
    },
  );
  expect(result.calls.map(({ path }) => path)).toEqual(['/n', '/m']);
  expect(result.readings.get('/out')?.output).toBe('base');
});

it('treats escaped pointer tokens as single property names', () => {
  const schema = { properties: { 'a/b': { properties: { '~': {} } } } };
  const result = play(
    schema,
    { 'a/b': { '~': 1 } },
    { path: '/a~1b/~0', value: 2 },
  );
  expect(result.readings.get('')?.output).toEqual({ 'a/b': { '~': 2 } });
});
