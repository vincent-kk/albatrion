import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';

it('applies departure source controls at the commit boundary', () => {
  const schema = {
    type: 'object',
    properties: {
      show: { type: JSON_VALUE_TYPES },
      p: {
        type: JSON_VALUE_TYPES,
        controls: { active: '../show', inactiveValue: 7 },
      },
      q: {
        type: JSON_VALUE_TYPES,
        controls: {
          active: '../show',
          inactiveValue: 'kept',
          unsetOnInactive: true,
        },
      },
    },
  };
  const hidden = play(
    schema,
    { show: true, p: 1, q: 'live' },
    { path: '/show', value: false },
  );
  expect(hidden.readings.get('/p')).toMatchObject({
    isLive: false,
    keptSource: 7,
    output: undefined,
  });
  expect(hidden.readings.get('/q')).toMatchObject({
    isLive: false,
    keptSource: undefined,
  });
  expect(
    step(schema, hidden.state, { path: '/show', value: true }).readings.get(
      '/p',
    )?.output,
  ).toBe(7);
});

it('discards a default and its mark when its follow-up Solve fails', () => {
  const schema = {
    type: 'object',
    properties: {
      p: { type: ['string', 'number'], default: '42' },
      copy: { type: JSON_VALUE_TYPES, controls: { derived: '../p' } },
    },
    allOf: [
      {
        controls: { active: './copy === "42"' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const result = play(schema, {});
  expect(result.error?.kind).toBe('solve');
  expect(result.readings.get('/p')).toMatchObject({
    keptSource: undefined,
    output: undefined,
  });
  expect(result.state.memory.marks.size).toBe(0);
});

it('an injection changing the dependency is a new Solve', () => {
  const schema = {
    type: 'object',
    properties: {
      x: { type: JSON_VALUE_TYPES, default: 1 },
      d: { type: JSON_VALUE_TYPES, controls: { derived: '../x * 10' } },
      k: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => v === 1 ? ({"../x": 3}) : ({})' },
      },
    },
  };
  const result = play(
    schema,
    {},
    {
      kind: 'batch',
      writes: [
        { path: '/x', value: 2 },
        { path: '/d', value: 999 },
        { path: '/k', value: 1 },
      ],
    },
  );
  expect(result.readings.get('/d')?.output).toBe(30);
});

it('discards transient defaults before the next appearance', () => {
  const schema = {
    type: 'object',
    properties: {
      go: {
        type: JSON_VALUE_TYPES,
        controls: { injectTo: 'v => v === "tmp" ? ({"../go": "end"}) : ({})' },
      },
      tmp: {
        type: JSON_VALUE_TYPES,
        controls: { active: '../go === "tmp" || ../go === "next"' },
      },
    },
    allOf: [
      {
        controls: { active: './go === "tmp"' },
        properties: { tmp: { default: 'X' } },
      },
      {
        controls: { active: './go === "next"' },
        properties: { tmp: { default: 'Y' } },
      },
    ],
  };
  const loaded = play(schema, { go: 'start' });
  const transient = step(schema, loaded.state, { path: '/go', value: 'tmp' });
  expect(transient.state.memory.marks.size).toBe(0);
  const next = step(schema, transient.state, { path: '/go', value: 'next' });
  expect(next.readings.get('/tmp')?.output).toBe('Y');
});

it('restores loaded membership when the form is an array', () => {
  const schema = { type: 'array', items: { type: JSON_VALUE_TYPES } };
  const changed = play(
    schema,
    [1, 2],
    { path: '', value: [3] },
    { path: '', value: [4, 5] },
  );
  const reset = step(schema, changed.state, { kind: 'reset', path: '' });
  expect(reset.readings.get('')?.output).toEqual([1, 2]);
});
