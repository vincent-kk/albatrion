import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('treats a present undefined default as the last default contribution', () => {
  const schema = {
    type: 'object',
    controls: { fields: [{ targets: ['value'], controls: { default: 1 } }] },
    properties: {
      value: { type: 'number', default: 2, controls: { default: undefined } },
    },
  };
  expect(play(schema, {}).readings.get('/value')?.output).toBeUndefined();
});

it('restores the ordinary empty output rule when an authored option overrides with undefined', () => {
  const schema = {
    type: 'object',
    properties: {
      omit: { type: 'boolean' },
      box: { type: 'object', options: { omitEmpty: false } },
    },
    allOf: [
      {
        controls: { active: './omit' },
        properties: { box: { options: { omitEmpty: undefined } } },
      },
    ],
  };
  const loaded = play(schema, { omit: false, box: {} });
  expect(loaded.readings.get('/box')?.output).toEqual({});
  const changed = step(schema, loaded.state, { path: '/omit', value: true });
  expect(changed.readings.get('/box')).toMatchObject({
    isLive: true,
    value: {},
    output: undefined,
  });
});

it('detaches a formula when a later declaration supplies an undefined derived control', () => {
  const schema = {
    type: 'object',
    properties: {
      off: { type: 'boolean' },
      from: { type: 'string' },
      value: { type: 'string', controls: { derived: '../from' } },
    },
    allOf: [
      {
        controls: { active: './off' },
        properties: { value: { controls: { derived: undefined } } },
      },
    ],
  };
  const initial = play(schema, { off: false, from: 'before' });
  expect(initial.readings.get('/value')?.value).toBe('before');
  const off = step(schema, initial.state, { path: '/off', value: true });
  const changed = step(schema, off.state, { path: '/from', value: 'after' });
  expect(changed.readings.get('/value')?.value).toBe('before');
  const on = step(schema, changed.state, { path: '/off', value: false });
  expect(on.readings.get('/value')?.value).toBe('after');
});
